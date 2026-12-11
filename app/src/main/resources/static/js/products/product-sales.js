const metrics = [
  { key: "units", label: "Sales (units)" },
  { key: "revenue", label: "Revenue" },
  { key: "profit", label: "Profit" }
];
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const numbers = new Intl.NumberFormat("en-US");

function format(value, key) {
  if (value === null) return "Unavailable";
  return key === "units" ? numbers.format(Number(value)) : money.format(Number(value));
}

function localDate(date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0")].join("-");
}

function dateString(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function element(tag, text, attributes = {}) {
  const node = document.createElement(tag);
  if (text !== null) node.textContent = text;
  Object.entries(attributes).forEach(([key, value]) => node.setAttribute(key, value));
  return node;
}

function svgElement(tag, attributes, text) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  Object.entries(attributes).forEach(([key, value]) => node.setAttribute(key, value));
  if (text !== undefined) node.textContent = text;
  return node;
}

/** Draws recorded daily amounts, retaining zero days and unknown profit gaps. */
export function renderProductChart(container, data, metric) {
  container.replaceChildren();
  if (!data.totals.transactions) {
    container.textContent = "No sales for this product in this date range.";
    return;
  }
  const values = data.daily.map(day => day[metric.key] === null ? null : Number(day[metric.key]));
  const known = values.filter(value => value !== null);
  if (!known.length) {
    container.textContent = "Profit is unavailable because these sales have no saved production cost.";
    return;
  }
  const width = Math.max(480, data.daily.length * 20 + 125);
  const left = 105;
  const right = width - 20;
  const top = 20;
  const bottom = 175;
  const minimum = Math.min(0, ...known);
  const maximum = Math.max(0, ...known);
  const range = maximum - minimum || 1;
  const y = value => bottom - (value - minimum) / range * (bottom - top);
  const step = (right - left) / data.daily.length;
  const svg = svgElement("svg", {
    viewBox: `0 0 ${width} 220`, width, height: 220, role: "img",
    "aria-label": `${metric.label} for this product by day, ${data.start} through ${data.end}`
  });
  if (data.daily.length > 20) svg.style.minWidth = `${width}px`;
  const ticks = maximum === minimum ? [0] : [maximum, minimum];
  ticks.forEach(value => {
    svg.append(svgElement("line", {
      x1: left, x2: right, y1: y(value), y2: y(value), stroke: "var(--border)"
    }));
    svg.append(svgElement("text", {
      x: left - 8, y: y(value) + 4, "text-anchor": "end"
    }, format(value, metric.key)));
  });
  svg.append(svgElement("line", {
    x1: left, x2: right, y1: y(0), y2: y(0), stroke: "var(--text-secondary)"
  }));
  data.daily.forEach((day, index) => {
    const value = values[index];
    const x = left + step * (index + 0.15);
    const label = `${day.date}: ${format(value, metric.key)}`;
    if (value === null) {
      const marker = svgElement("text", {
        x: x + step * 0.35, y: y(0) - 6, "text-anchor": "middle",
        "aria-label": label
      }, "?");
      marker.append(svgElement("title", {}, label));
      svg.append(marker);
    } else {
      const bar = svgElement("rect", {
        x, y: Math.min(y(value), y(0)), width: step * 0.7,
        height: Math.abs(y(value) - y(0)),
        fill: value < 0 ? "#b42318" : "var(--primary)",
        tabindex: "0", "aria-label": label
      });
      bar.append(svgElement("title", {}, label));
      svg.append(bar);
    }
    if (index % Math.max(1, Math.ceil(data.daily.length / 7)) === 0 ||
        index === data.daily.length - 1) {
      svg.append(svgElement("text", {
        x: x + step * 0.35, y: bottom + 26, "text-anchor": "middle"
      }, day.date.slice(5)));
    }
  });
  container.append(svg);
}

/** Owns the product panel's independent date filter and asynchronous chart state. */
export function createProductSales(panel) {
  const section = panel.querySelector(".product-stats");
  const graph = section.querySelector(".graph");
  graph.classList.add("product-sales-chart");
  const cards = metrics.map(metric =>
    section.querySelector(".stat-" + (metric.key === "units" ? "sales" : metric.key)));
  const buttons = [...section.querySelectorAll(".graph-buttons button:not(.date-range)")];
  cards[0].previousElementSibling.textContent = "Sales (units)";
  cards[1].previousElementSibling.textContent = "Revenue";
  cards[2].previousElementSibling.textContent = "Profit";

  // Date validation belongs to its own form, so it cannot block saving product edits.
  const filterForm = element("form", null, { id: "product-sales-filter" });
  panel.querySelector(".product-form").before(filterForm);
  const filters = element("div", null, { class: "product-sales-filters" });
  const dateInput = (name, label) => {
    const wrapper = element("label", label);
    const input = element("input", null, {
      type: "date", name, class: "input", form: filterForm.id,
      required: "", "aria-label": label
    });
    wrapper.append(input);
    filters.append(wrapper);
    return input;
  };
  // const start = dateInput("start", "From");
  // const end = dateInput("end", "Through");

  // const apply = element("button", "Apply", { type: "button", class: "btn" });
  // filters.append(apply);
  // const today = new Date();
  // const first = new Date(today);
  // first.setDate(first.getDate() - 29);
  // start.value = localDate(first);
  // end.value = localDate(today);
  // const scope = element("p", "Selected period · This product only; subproducts have their own graphs.",
  //   { class: "product-sales-note" });
  // section.prepend(filters, scope);

  const today = new Date();
  const monthAgo = new Date(today);
  monthAgo.setDate(today.getDate() - 29);
  
  if (typeof flatpickr !== "function") {
    clearDisplay("Date picker unavailable.");
    status.textContent = "Could not load the date picker. Check your connection and refresh.";
    return;
  }
  
  flatpickr("#date-range", {
      mode: "range",
      static: true,
      dateFormat: "M j, Y",
      defaultDate: [monthAgo, today],
      maxDate: "today",
      position: "auto left",
      appendTo: document.querySelector(".panel-product"),
      locale: { rangeSeparator: " - " },
      onChange: selectedDates => {
          if (selectedDates.length === 2) {
            load(selectedDates[0], selectedDates[1]);
          } else {
            ++requestVersion;
            activeRequest?.abort();
            clearDisplay("Select an end date.");
            status.textContent = "Select an end date to load the summary.";
          }
      },
      onOpen: function(selectedDates, dateStr, instance) {
        // Guarantee the dropdown matches the displayed month grid every time it opens
        instance.monthsDropdownContainer.value = instance.currentMonth;
      },

      onMonthChange: function(selectedDates, dateStr, instance) {
        instance.monthsDropdownContainer.value = instance.currentMonth;
      },
      onClose: selectedDates => {
          if (selectedDates.length === 1) {
            load(selectedDates[0], selectedDates[0]);
          }
      }
  });

  const status = element("p", "", { class: "product-sales-note", role: "status", "aria-live": "polite" });
  graph.before(status);
  const retry = element("button", "Retry loading sales", { type: "button", class: "btn" });
  retry.classList.add("product-sales-retry");
  retry.hidden = true;
  graph.after(retry);
  const details = element("details", null, { class: "product-sales-data" });
  details.append(element("summary", "View daily values", { type: "button", class: "btn btn-dark" }));
  graph.after(details);

  let productId = null;
  let data = null;
  let mode = 0;
  let version = 0;
  let activeRequest;

  function clearDisplay(message) {
    data = null;
    cards.forEach(card => { card.textContent = "—"; });
    graph.textContent = message;
    details.hidden = true;
    retry.hidden = true;
    buttons.forEach(button => { button.disabled = true; button.text = "DISABLED"; });
  }

  function render() {
    const metric = metrics[mode];
    buttons.forEach((button, index) => {
      button.disabled = false;
      button.classList.toggle("btn-dark", index === mode);
      button.setAttribute("aria-pressed", String(index === mode));
    });
    renderProductChart(graph, data, metric);
  }

  function renderTable() {
    details.querySelector("table")?.remove();
    const table = element("table", null);
    table.append(element("caption", `Daily values, ${data.start} through ${data.end}`));
    const head = element("thead", null);
    const header = element("tr", null);
    ["Date", ...metrics.map(metric => metric.label)].forEach(label =>
      header.append(element("th", label, { scope: "col" })));
    head.append(header);
    const body = element("tbody", null);
    data.daily.forEach(day => {
      const row = element("tr", null);
      row.append(element("th", day.date, { scope: "row" }));
      metrics.forEach(metric => row.append(element("td", format(day[metric.key], metric.key))));
      body.append(row);
    });
    table.append(head, body);
    details.append(table);
    details.hidden = !data.totals.transactions;
  }

  async function load(start, end) {
    const requestVersion = ++version;
    activeRequest?.abort();
    clearDisplay("Loading product sales…");
    graph.setAttribute("aria-busy", "false");
    if (productId === null) return;
    const duration = (Date.parse(end) - Date.parse(start)) / 86400000;
    if (!start || !end || !Number.isFinite(duration) || duration < 0 || duration > 365) {
      graph.textContent = "Choose valid dates to view this product's sales.";
      status.textContent = "Choose a start and end date covering no more than 366 days.";
      return;
    }
    
    const query = new URLSearchParams({
        start: dateString(start),
        end: dateString(end),
        productId
    });
    // const query = new URLSearchParams({ start: start, end: end, productId });
    activeRequest = new AbortController();
    status.textContent = "Loading product sales…";
    graph.setAttribute("aria-busy", "true");
    try {
      const response = await fetch(`/api/summary?${query}`, {
        signal: activeRequest.signal, cache: "no-store"
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Could not load product sales.");
      if (!result.totals || !Array.isArray(result.daily) || !result.daily.length) {
        throw new Error("The server returned invalid sales data.");
      }
      if (requestVersion !== version) return;
      data = result;
      metrics.forEach((metric, index) => { cards[index].textContent = format(data.totals[metric.key], metric.key); });
      // scope.textContent = `${data.start} through ${data.end} · This product only; subproducts have their own graphs.`;
      // scope.textContent = ``;
      status.textContent = data.totals.missingCostSales > 0
        ? `${data.totals.missingCostSales} sale record(s) have no saved production cost. Profit is unavailable for affected days, marked ?. No-sale days are zero.`
        : "";
        // : "Revenue includes sale discounts. Profit subtracts the production cost saved at the time of sale.";
      render();
      renderTable();
    } catch (error) {
      if (requestVersion !== version || error.name === "AbortError") return;
      clearDisplay("Product sales unavailable.");
      status.textContent = error.message || "Could not load product sales.";
      retry.hidden = false;
    } finally {
      if (requestVersion === version) graph.setAttribute("aria-busy", "false");
    }
  }

  buttons.forEach((button, index) => button.addEventListener("click", () => {
    mode = index;
    if (data) render();
  }));
  // apply.addEventListener("click", () => { void load(); });
  retry.addEventListener("click", () => { void load(); });
  filterForm.addEventListener("submit", event => {
    event.preventDefault();
    void load();
  });
  // [start, end].forEach(input => input.addEventListener("input", () => {
  //   ++version;
  //   activeRequest?.abort();
  //   clearDisplay("Select Apply to load the chosen dates.");
  //   graph.setAttribute("aria-busy", "false");
  //   // status.textContent = "Select Apply to update the totals and graph.";
  // }));

  function clear() {
    productId = null;
    ++version;
    activeRequest?.abort();
    clearDisplay("Select a product to view its sales.");
    graph.setAttribute("aria-busy", "false");
    status.textContent = "";
  }
  panel.addEventListener("beforetoggle", event => {
    if (event.newState === "closed") clear();
  });
  document.addEventListener("sales:changed", () => {
    if (productId !== null && panel.matches(":popover-open")) void load();
  });
  clear();
  return {
    clear,
    show(id) {
      if (!panel.matches(":popover-open")) return;
      productId = id;
      mode = 0;
      void load();
    }
  };
}
