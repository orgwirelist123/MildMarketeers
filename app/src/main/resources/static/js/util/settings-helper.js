"use strict";

const STORAGE_KEY_CURRENCY = "mildmarketeers.settings.currency.v1"
const STORAGE_KEY_TIME_ZONE = "mildmarketeers.settings.time_zone.v1"
const STORAGE_KEY_TIME_FORMAT = "mildmarketeers.settings.time_format.v1"
const STORAGE_KEY_DATE_FORMAT = "mildmarketeers.settings.date_format.v1"
const STORAGE_KEY_DARK_MODE = "mildmarketeers.settings.dark_mode.v1"

/*
- Currency
  - Products list display
  - View product: revenue, profit, component costs from parent, component costs, cost per unit, price per unit, suggested price, revenue (chart), profit (chart)
  - Register sale: price per unit, discount, total
  - Sales page: total
  - Summary: total revenue, total profit, revenue chart, profit chart, highest revenue products, most profitable products, 
- Time Zone
  - Sales page: date
  - Summary page: sales chart, revenue chart, profit chart
  - Database management: last backup, backup dates
- Time Format
  - Database management: last backup, backup dates, load backup
- Date Format
  - View product: from, through, and the date underneath (xyz through xyz), sales (chart), revenue (chart), profit (chart)
  - Sales page: date
  - Summary page: sales chart, revenue chart, profit chart, time selection
  - Database management: last backup, backup dates

- Dark Mode <- might have to be scrapped
*/

/*
<button type="button" class="selected">USD ($)</button>
<button type="button">CAD ($)</button>
<button type="button">EUR (€)</button>
<button type="button">GBP (£)</button>
<button type="button">RMB (¥)</button>
<button type="button">JPY (¥)</button>      
*/

const CURRENCY_SYMBOLS = {
    USD: "$",
    CAD: "$",
    EUR: "€",
    GBP: "£",
    RMB: "¥",
    JPY: "¥"
}
const DEFAULT_CURRENCY_SETTING = Object.keys(CURRENCY_SYMBOLS)[0];

const CURRENCY_TO_LOCALE = {
    USD: "en-US",
    CAD: "en-CA",
    EUR: "en-150",
    GBP: "en-GB",
    RMB: "zh-CN",
    JPY: "ja-JP"
}

function validCurrencySetting(chosenSetting) {
    return chosenSetting in Object.keys(CURRENCY_SYMBOLS);
}

function getCurrencySetting() {
    let currencySetting = localStorage.getItem(STORAGE_KEY_CURRENCY)
    console.log("Currency Setting:", currencySetting);
    if (!validCurrencySetting(currencySetting)) {
        setCurrencySetting(DEFAULT_CURRENCY_SETTING);
        // throw new Warning("Invalid currency setting, resetting to default.");
        return DEFAULT_CURRENCY_SETTING;
    }
    return currencySetting;
}

function getCurrencySymbol() {
    return CURRENCY_SYMBOLS[getCurrencySetting()];
}

/*
TO DO:
- Update formatMoney to take in currency for .toLocaleString
- Link all formatMoney to use settings-helper's formatMoney
*/
// function formatMoney(cents) {
//     const [whole, fraction] = decimalMoney(cents).split(".");
//     return `$${BigInt(whole).toLocaleString("en-US")}.${fraction}`;
// }

function setCurrencySetting(currencySetting) {
    if (!validCurrencySetting(currencySetting)) {
		throw new Error("Check the currency setting.");
    }
    localStorage.setItem(STORAGE_KEY_CURRENCY, currencySetting);
}

export function decimalMoney(cents) {
    return `${cents / 100n}.${String(cents % 100n).padStart(2, "0")}`;
}

export function formatCurrency(price) {
    // const [whole, fraction] = decimalMoney(cents).split(".");
    const currencySetting = getCurrencySetting();
    const locale = CURRENCY_TO_LOCALE[currencySetting];

    return new Intl.NumberFormat(locale, { style: "currency", currency: currencySetting }).format(price);
    // return `${BigInt(whole).toLocaleString(locale, { style: "currency", currency: currencySetting })}.${fraction}`;
}
                // new Intl.NumberFormat("en-US", {
                //     style: "currency",
                //     currency: "USD"
                // }).format(productFamily.Data.sellPrice);

function getTimeZone() {

}

function getTimeFormat() {

}

function getDateFormat() {

}

function setDarkModeOn() {

}

function setDarkModeOff() {

}