# Sales graphs in the product panel

Open Products, then View on a product or subproduct. The existing product panel
now shows Sales (units), Revenue, and Profit for the selected date range.
The default is the last 30 calendar days including today. Set From and Through,
then select Apply; both dates are included, with a maximum of 366 days.

Each panel shows that product ID only. A parent's sales do not include its
subproducts. Use a subproduct's own View button for its sales. The Summary page
continues to show the whole business.

## Calculations and behavior

- The shared GET /api/summary endpoint accepts an optional integer productId.
  Omitting it preserves the existing business summary behavior.
- Only current Sale records are counted, excluding inherited SaleHistory rows.
- Revenue is quantity times the saved selling price, minus the sale's discount.
- Profit subtracts quantity times the saved production_cost_per_unit. Changing
  today's component costs does not change historical profit.
- A missing saved cost makes that day's profit and the period's profit unavailable.
  A question mark identifies the affected day; known days remain visible.
- No-sale days are zero. Empty periods show an explanatory message and zero totals.
- Negative profit appears below zero in red. View daily values provides a text table.
- Loading, errors, retry, and date changes clear old figures. A response from a
  previously viewed product cannot overwrite the current panel.
- Registering a sale refreshes an open product graph via the existing sales:changed
  event. Add Product clears and hides the sales section.
- Date inputs belong to a separate form so their validation cannot block editing
  a product. Graph errors do not disable the product form.

No schema migration is added. The already merged summary feature's
production_cost_per_unit column is required.

## Automated tests

From the repository root:

```bash
bash gradlew :app:classes :app:test --tests org.mildmarketeers.controller.SummaryControllerTest
```

These seven tests mock JDBC connections and do not read or change any database.
They cover product filtering, existing whole-business behavior, missing saved
costs, zero-filled dates, losses and exact money, invalid ranges, and the 366-day limit.

## Manual acceptance check

Use disposable QA products in the development database:

1. Create a parent with a $2 component cost, $5 selling price, and sufficient stock.
2. Create a child under that parent, with its own $1 component and $8 selling price.
   Confirm its displayed total cost is $3.
3. Sell 2 parent units without a discount: its panel should show 2 units,
   $10 revenue, and $6 profit when the sale date is in range.
4. Sell 1 child without a discount: its own panel should show 1 unit, $8 revenue,
   and $5 profit. The parent's numbers must stay unchanged.
5. Sell another child with a $1 discount: the child's totals should become
   2 units, $15 revenue, and $9 profit.
6. Choose a single day without sales: verify zero totals and the empty message.
   Choose a single day with sales: verify a single bar.
7. Switch among Sales, Revenue, and Profit. Check the daily values table.
8. Choose a range containing an existing legacy sale with no recorded production
   cost: verify Unavailable profit and a question mark on its affected day.
9. Switch products and open Add Product: verify old figures do not remain.
10. Open Summary and verify that its totals still include all products.

The product panel opens under the existing View label and still permits editing
and saving product details beneath the graphs.
