/**
 * Copies the summary of «Статки» into this Google Sheet for the phone widget.
 * Paste into Extensions → Apps Script of an empty sheet named «Статки віджет».
 *
 * 1. Set APP_URL below to the address of your app.
 * 2. Run setup() once and allow access. The log shows a new key.
 * 3. In Vercel add the variable WIDGET_KEY with that key and redeploy.
 * 4. Run sync() once: the sheet fills, then updates every 30 minutes.
 */
const APP_URL = "https://YOUR-APP.vercel.app";

function setup() {
  const props = PropertiesService.getScriptProperties();
  let key = props.getProperty("WIDGET_KEY");
  if (!key) {
    key = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, "");
    props.setProperty("WIDGET_KEY", key);
  }
  ScriptApp.getProjectTriggers().forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("sync").timeBased().everyMinutes(30).create();
  console.log("WIDGET_KEY = " + key);
}

function sync() {
  const key = PropertiesService.getScriptProperties().getProperty("WIDGET_KEY");
  const response = UrlFetchApp.fetch(APP_URL + "/api/widget", {
    headers: { Authorization: "Bearer " + key },
    muteHttpExceptions: true,
  });
  // On an error keep the last good numbers in the sheet.
  if (response.getResponseCode() !== 200) throw new Error("HTTP " + response.getResponseCode());
  const data = JSON.parse(response.getContentText());

  const rows = [
    ["asOf", data.asOf, "", ""],
    ["currency", data.currency, "", ""],
    ["netWorth", data.netWorth, "", ""],
    ["day", data.day.abs, data.day.pct, ""],
    ["stale", data.stale ? 1 : 0, "", ""],
  ];
  data.history.forEach((p) => rows.push(["history", p.date, p.value, ""]));
  data.movers.forEach((m) => rows.push(["mover", m.symbol, m.abs, m.pct]));

  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
  sheet.clearContents();
  // Plain text, so dates and numbers reach the widget exactly as sent.
  sheet.getRange(1, 1, rows.length, 4).setNumberFormat("@").setValues(rows.map((r) => r.map((v) => (v === null ? "" : String(v)))));
}
