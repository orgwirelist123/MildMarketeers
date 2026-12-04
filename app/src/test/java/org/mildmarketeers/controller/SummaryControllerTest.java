package org.mildmarketeers.controller;

import static org.junit.Assert.*;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

import java.math.BigDecimal;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.Before;
import org.junit.Test;
import org.mockito.ArgumentCaptor;

/** Verifies shared summary/product calculations without touching any database. */
public class SummaryControllerTest {
  private Connection connection;
  private PreparedStatement statement;
  private SummaryController controller;

  private record Sale(int productId, String name, String date, int quantity,
      String revenue, String cost) {}

  @Before
  public void setup() throws Exception {
    connection = mock(Connection.class);
    statement = mock(PreparedStatement.class);
    when(connection.prepareStatement(anyString())).thenReturn(statement);
    controller = new SummaryController(() -> connection);
  }

  private void sales(Sale... sales) throws Exception {
    ResultSet rows = mock(ResultSet.class);
    AtomicInteger index = new AtomicInteger(-1);
    when(statement.executeQuery()).thenReturn(rows);
    when(rows.next()).thenAnswer(call -> index.incrementAndGet() < sales.length);
    when(rows.getInt("product_id")).thenAnswer(call -> sales[index.get()].productId());
    when(rows.getInt("quantity")).thenAnswer(call -> sales[index.get()].quantity());
    when(rows.getString("name")).thenAnswer(call -> sales[index.get()].name());
    when(rows.getObject("date", LocalDate.class))
        .thenAnswer(call -> LocalDate.parse(sales[index.get()].date()));
    when(rows.getBigDecimal("revenue"))
        .thenAnswer(call -> new BigDecimal(sales[index.get()].revenue()));
    when(rows.getBigDecimal("production_cost_per_unit")).thenAnswer(call -> {
      String cost = sales[index.get()].cost();
      return cost == null ? null : new BigDecimal(cost);
    });
  }

  private Map<?, ?> totals(Map<String, Object> result) {
    return (Map<?, ?>) result.get("totals");
  }

  private Map<?, ?> day(Map<String, Object> result, int index) {
    return (Map<?, ?>) ((List<?>) result.get("daily")).get(index);
  }

  @Test
  public void productQueryBindsIdAndUsesRecordedCosts() throws Exception {
    sales(new Sale(2, "Child", "2026-11-17", 2, "15.00", "3.00"));
    var result = controller.summary("2026-11-16", "2026-11-18", 2);
    assertEquals(2L, totals(result).get("units"));
    assertEquals("15.00", totals(result).get("revenue"));
    assertEquals("9.00", totals(result).get("profit"));
    assertEquals(0L, day(result, 0).get("units"));
    assertEquals(0L, day(result, 2).get("units"));
    verify(statement).setInt(3, 2);
    verify(statement).setObject(1, LocalDate.of(2026, 11, 16));
    verify(statement).setObject(2, LocalDate.of(2026, 11, 18));
    ArgumentCaptor<String> sql = ArgumentCaptor.forClass(String.class);
    verify(connection).prepareStatement(sql.capture());
    assertTrue(sql.getValue().contains("AND s.product_id = ?"));
    assertTrue(sql.getValue().contains("FROM ONLY public.\"Sale\""));
    assertTrue(sql.getValue().contains("s.quantity * s.unit_price - s.discount"));
    verify(connection).close();
  }

  @Test
  public void businessSummaryStillIncludesMultipleProducts() throws Exception {
    sales(new Sale(1, "Parent", "2026-11-17", 2, "10.00", "2.00"),
        new Sale(2, "Child", "2026-11-17", 1, "8.00", "3.00"));
    var result = controller.summary("2026-11-17", "2026-11-17", null);
    assertEquals(3L, totals(result).get("units"));
    assertEquals("18.00", totals(result).get("revenue"));
    assertEquals("11.00", totals(result).get("profit"));
    assertEquals(2, ((List<?>) result.get("products")).size());
    verify(statement, never()).setInt(anyInt(), anyInt());
  }

  @Test
  public void missingCostMakesOnlyAffectedDaysAndTotalProfitUnknown() throws Exception {
    sales(new Sale(2, "Child", "2026-11-17", 1, "8.00", null),
        new Sale(2, "Child", "2026-11-18", 1, "8.00", "3.00"));
    var result = controller.summary("2026-11-16", "2026-11-18", 2);
    assertNull(totals(result).get("profit"));
    assertEquals(1L, totals(result).get("missingCostSales"));
    assertEquals("0", day(result, 0).get("profit"));
    assertNull(day(result, 1).get("profit"));
    assertEquals("5.00", day(result, 2).get("profit"));
  }

  @Test
  public void emptyRangeHasZeroTotalsAndEveryCalendarDay() throws Exception {
    sales();
    var result = controller.summary("2026-11-17", "2026-11-19", 2);
    assertEquals(0L, totals(result).get("transactions"));
    assertEquals("0", totals(result).get("profit"));
    assertEquals(3, ((List<?>) result.get("daily")).size());
    assertEquals("2026-11-19", day(result, 2).get("date"));
  }

  @Test
  public void lossesAndFractionalMoneyArePreservedExactly() throws Exception {
    sales(new Sale(2, "Child", "2026-11-17", 3, "0.30", "0.25"),
        new Sale(2, "Child", "2026-11-17", 1, "0.10", "0.00"));
    var result = controller.summary("2026-11-17", "2026-11-17", 2);
    assertEquals("0.40", totals(result).get("revenue"));
    assertEquals("-0.35", totals(result).get("profit"));
  }

  @Test
  public void invalidOrExcessiveDatesNeverOpenAConnection() {
    SummaryController invalid = new SummaryController(() -> {
      throw new AssertionError("Invalid dates must not access the database.");
    });
    assertThrows(IllegalArgumentException.class, () -> invalid.summary("", "2026-11-17", 2));
    assertThrows(IllegalArgumentException.class,
        () -> invalid.summary("2026-11-18", "2026-11-17", 2));
    assertThrows(IllegalArgumentException.class,
        () -> invalid.summary("2026-01-01", "2027-01-02", 2));
  }

  @Test
  public void permits366InclusiveDays() throws Exception {
    sales();
    var result = controller.summary("2026-01-01", "2027-01-01", 2);
    assertEquals(366, ((List<?>) result.get("daily")).size());
  }
}
