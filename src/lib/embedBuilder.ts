import type { PlatformConfig, SheetColumnMapping } from '../types/events.ts';
import { sanitizeGlobalIdentifier } from './rowMapper.ts';

export function resolveIngestEndpoint(config: PlatformConfig, appOrigin: string): string {
  const baseOrigin = appOrigin.replace(/\/+$/, '');
  if (config.settings.deliveryMode === 'apps_script' && config.settings.appsScriptUrl.trim()) {
    return config.settings.appsScriptUrl.trim();
  }
  return `${baseOrigin}/api/events`;
}

export function buildEmbedScript(config: PlatformConfig, appOrigin: string): string {
  const globalName = sanitizeGlobalIdentifier(config.settings.globalName);
  const endpoint = resolveIngestEndpoint(config, appOrigin);
  const activeListeners = config.listeners.filter((l) => l.enabled);

  const runtimeConfig = {
    endpoint,
    globalName,
    deliveryMode: config.settings.deliveryMode,
    transport: config.settings.transport,
    acceptAnyEvent: config.settings.acceptAnyEvent,
    autoCaptureClicks: config.settings.autoCaptureClicks,
    autoCaptureForms: config.settings.autoCaptureForms,
    autoCapturePageViews: config.settings.autoCapturePageViews,
    consoleErrors: config.settings.consoleErrors,
    columns: config.columns.map((c) => ({ header: c.header, source: c.source })),
    listeners: activeListeners,
  };

  const serializedConfig = JSON.stringify(runtimeConfig).replace(/</g, '\\u003c');

  return `(function(win, doc) {
  "use strict";
  var CFG = ${serializedConfig};
  var firedOnce = Object.create(null);
  var lastFiredAt = Object.create(null);

  function txId() {
    if (win.crypto && typeof win.crypto.randomUUID === "function") {
      return win.crypto.randomUUID();
    }
    return "tx_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 10);
  }

  function normalizeSpace(str) {
    return String(str || "").replace(/\\s+/g, " ").trim().slice(0, 160);
  }

  // Visible text extraction that never pulls <style>, <script>, or hidden DOM fragments
  function visibleText(el) {
    if (!el) return "";
    if (typeof el.innerText === "string" && el.innerText.trim()) {
      return normalizeSpace(el.innerText);
    }
    var parts = [];
    var walker = function(node) {
      if (!node) return;
      if (node.nodeType === 3) {
        parts.push(node.nodeValue || "");
        return;
      }
      if (node.nodeType !== 1) return;
      var tag = String(node.tagName || "").toUpperCase();
      if (tag === "STYLE" || tag === "SCRIPT" || tag === "NOSCRIPT" || tag === "TEMPLATE") return;
      if (node.getAttribute && node.getAttribute("aria-hidden") === "true") return;
      var kids = node.childNodes;
      for (var i = 0; i < kids.length; i++) walker(kids[i]);
    };
    walker(el);
    return normalizeSpace(parts.join(" "));
  }

  // W3C Accessible Name calculation (AccName order, zero page scraping)
  function getAccessibleName(el) {
    if (!el || el.nodeType !== 1) return "";
    if (el.getAttribute) {
      var labelledBy = el.getAttribute("aria-labelledby");
      if (labelledBy) {
        var ids = labelledBy.trim().split(/\\s+/);
        var chunks = [];
        for (var i = 0; i < ids.length; i++) {
          var ref = doc.getElementById(ids[i]);
          if (ref) {
            var refTxt = visibleText(ref);
            if (refTxt) chunks.push(refTxt);
          }
        }
        if (chunks.length) return normalizeSpace(chunks.join(" "));
      }
      var ariaLabel = el.getAttribute("aria-label");
      if (ariaLabel && ariaLabel.trim()) return normalizeSpace(ariaLabel);
    }

    var tag = String(el.tagName || "").toUpperCase();
    if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") {
      if (el.id) {
        try {
          var lbl = doc.querySelector('label[for="' + String(el.id).replace(/"/g, '\\"') + '"]');
          if (lbl) {
            var lblTxt = visibleText(lbl);
            if (lblTxt) return lblTxt;
          }
        } catch (_e) {}
      }
      var parentLbl = el.closest ? el.closest("label") : null;
      if (parentLbl) {
        var pTxt = visibleText(parentLbl);
        if (pTxt) return pTxt;
      }
      var type = String(el.type || "").toLowerCase();
      if ((type === "submit" || type === "button" || type === "reset") && el.value) {
        return normalizeSpace(el.value);
      }
      if (el.placeholder) return normalizeSpace(el.placeholder);
    }

    if (tag === "IMG" && el.getAttribute && el.getAttribute("alt")) {
      return normalizeSpace(el.getAttribute("alt"));
    }

    var text = visibleText(el);
    if (text) return text;

    if (el.querySelector) {
      var img = el.querySelector("img[alt]");
      if (img && img.getAttribute("alt")) return normalizeSpace(img.getAttribute("alt"));
      var svgTitle = el.querySelector("svg title");
      if (svgTitle && svgTitle.textContent) return normalizeSpace(svgTitle.textContent);
    }

    if (el.getAttribute && el.getAttribute("title")) {
      return normalizeSpace(el.getAttribute("title"));
    }
    return "";
  }

  function getAriaRole(el) {
    if (!el || el.nodeType !== 1) return "";
    var explicit = el.getAttribute && el.getAttribute("role");
    if (explicit) return explicit.trim().toLowerCase();
    var tag = String(el.tagName || "").toUpperCase();
    if (tag === "BUTTON") return "button";
    if (tag === "A" && el.hasAttribute && el.hasAttribute("href")) return "link";
    if (tag === "FORM") return "form";
    if (tag === "SELECT") return "combobox";
    if (tag === "TEXTAREA") return "textbox";
    if (tag === "INPUT") {
      var t = String(el.type || "text").toLowerCase();
      if (t === "submit" || t === "button" || t === "reset") return "button";
      if (t === "checkbox" || t === "radio") return t;
      return "textbox";
    }
    return tag.toLowerCase();
  }

  function getLandmark(el) {
    if (!el || !el.closest) return "";
    var region = el.closest("dialog, [role='dialog'], form, nav, [role='navigation'], header, footer, aside, main, [role='region'], section");
    if (!region) return "";
    var label = region.getAttribute && (region.getAttribute("aria-label") || "");
    if (!label && region.getAttribute && region.getAttribute("aria-labelledby")) {
      var ref = doc.getElementById(region.getAttribute("aria-labelledby").split(/\\s+/)[0]);
      if (ref) label = visibleText(ref);
    }
    if (!label && region.querySelector) {
      var heading = region.querySelector("h1, h2, h3");
      if (heading) label = visibleText(heading);
    }
    var tagName = (region.getAttribute && region.getAttribute("role")) || String(region.tagName || "").toLowerCase();
    return label ? normalizeSpace(label).slice(0, 80) : tagName;
  }

  function getAriaState(el) {
    var out = {};
    if (!el || !el.getAttribute) return out;
    var keys = ["aria-expanded", "aria-checked", "aria-selected", "aria-current", "aria-pressed"];
    for (var i = 0; i < keys.length; i++) {
      var val = el.getAttribute(keys[i]);
      if (val !== null) out[keys[i].replace("aria-", "")] = val;
    }
    return out;
  }

  function readUrlParams() {
    var out = {};
    if (!win.location || !win.location.search || !win.URLSearchParams) return out;
    try {
      var params = new win.URLSearchParams(win.location.search);
      params.forEach(function(val, key) {
        if (!/token|auth|secret|password|key/i.test(key)) {
          out[key] = String(val).slice(0, 120);
        }
      });
    } catch (_e) {}
    return out;
  }

  function readAttrs(el, names) {
    var out = {};
    if (!el || !el.getAttribute) return out;
    if (names && names.length) {
      for (var i = 0; i < names.length; i++) {
        var key = names[i];
        var val = el.getAttribute(key);
        if (val !== null) out[key.replace(/^data-/, "")] = val;
      }
    }
    // Also capture any semantic data-* mini data attached on the interacted element
    if (el.attributes) {
      for (var j = 0; j < el.attributes.length; j++) {
        var attr = el.attributes[j];
        if (attr && attr.name && attr.name.indexOf("data-") === 0) {
          var shortKey = attr.name.slice(5);
          if (shortKey && !/^(react|testid|v-|astro|radix|state|slot)/i.test(shortKey) && !(shortKey in out)) {
            out[shortKey] = String(attr.value || "").slice(0, 160);
          }
        }
      }
    }
    return out;
  }

  function readForm(formEl) {
    var out = {};
    if (!formEl || !win.FormData) return out;
    var fd = new win.FormData(formEl);
    fd.forEach(function(val, key) {
      var input = formEl.elements && formEl.elements.namedItem ? formEl.elements.namedItem(key) : null;
      var inputType = input && input.type ? String(input.type).toLowerCase() : "";
      if (inputType === "password" || /password|passcode|secret|cvv|card|ssn/i.test(key)) return;
      out[key] = typeof val === "string" ? val : (val && val.name ? val.name : "");
    });
    return out;
  }

  function matchesUrl(href, matchType, pattern) {
    if (!pattern || matchType === "any") return true;
    var url = String(href || "").toLowerCase();
    var p = String(pattern || "").toLowerCase();
    if (matchType === "exact") return url === p;
    if (matchType === "starts_with") return url.indexOf(p) === 0;
    if (matchType === "ends_with") return url.slice(-p.length) === p;
    return url.indexOf(p) !== -1;
  }

  function allowRun(rule) {
    if (rule.urlPattern && rule.urlMatchType && rule.urlMatchType !== "any") {
      var currentHref = win.location ? win.location.href : "";
      if (!matchesUrl(currentHref, rule.urlMatchType, rule.urlPattern)) return false;
    }
    if (rule.once && firedOnce[rule.id]) return false;
    var now = Date.now();
    if (rule.cooldownMs > 0 && lastFiredAt[rule.id] && (now - lastFiredAt[rule.id]) < rule.cooldownMs) {
      return false;
    }
    firedOnce[rule.id] = true;
    lastFiredAt[rule.id] = now;
    return true;
  }

  function send(envelope) {
    var body = JSON.stringify(envelope);
    if (CFG.transport === "beacon" && win.navigator && typeof win.navigator.sendBeacon === "function") {
      var blob = new Blob([body], { type: CFG.deliveryMode === "apps_script" ? "text/plain;charset=UTF-8" : "application/json" });
      var queued = win.navigator.sendBeacon(CFG.endpoint, blob);
      if (!queued && CFG.consoleErrors && win.console) {
        win.console.error("[" + CFG.globalName + "] sendBeacon failed to queue event:", envelope.event_name);
      }
      return Promise.resolve({ ok: queued });
    }
    var fetchOpts = CFG.deliveryMode === "apps_script"
      ? { method: "POST", body: body, keepalive: true, headers: { "Content-Type": "text/plain;charset=UTF-8" } }
      : { method: "POST", body: body, keepalive: true, headers: { "Content-Type": "application/json" } };

    return win.fetch(CFG.endpoint, fetchOpts).then(function(res) {
      if (!res.ok && CFG.consoleErrors && win.console) {
        res.text().then(function(txt) {
          win.console.error("[" + CFG.globalName + "] Event delivery failed (" + res.status + "):", txt);
        });
      }
      return res;
    }).catch(function(err) {
      if (CFG.consoleErrors && win.console) {
        win.console.error("[" + CFG.globalName + "] Network delivery error:", err);
      }
      throw err;
    });
  }

  function dispatch(eventName, payload, meta) {
    var info = meta || {};
    var accessibleName = info.accessible_name || info.target_text || "";
    var envelope = {
      transaction_id: txId(),
      timestamp_iso: new Date().toISOString(),
      event_name: String(eventName || "unnamed_event"),
      listener_type: info.listener_type || "direct",
      listener_id: info.listener_id || "",
      page_url: win.location ? win.location.href : "",
      page_title: doc ? doc.title : "",
      target_selector: info.target_selector || "",
      target_text: accessibleName,
      target_tag: info.target_tag || "",
      accessible_name: accessibleName,
      aria_role: info.aria_role || "",
      landmark: info.landmark || "",
      aria_state: info.aria_state || {},
      payload: payload && typeof payload === "object" ? payload : { value: payload }
    };
    return send(envelope);
  }

  function mergePayload(rule, basePayload, el) {
    var combined = {};
    if (rule && rule.includeUrlParams) {
      var params = readUrlParams();
      var pKeys = Object.keys(params);
      for (var p = 0; p < pKeys.length; p++) {
        combined[pKeys[p]] = params[pKeys[p]];
      }
    }
    var statics = (rule && rule.staticFields) || {};
    var staticKeys = Object.keys(statics);
    for (var s = 0; s < staticKeys.length; s++) {
      combined[staticKeys[s]] = statics[staticKeys[s]];
    }
    var attrs = readAttrs(el, rule ? rule.captureAttributes : []);
    var attrKeys = Object.keys(attrs);
    for (var a = 0; a < attrKeys.length; a++) {
      combined[attrKeys[a]] = attrs[attrKeys[a]];
    }
    var baseKeys = Object.keys(basePayload || {});
    for (var b = 0; b < baseKeys.length; b++) {
      combined[baseKeys[b]] = basePayload[baseKeys[b]];
    }
    return combined;
  }

  function findInteractiveTarget(rawTarget) {
    if (!rawTarget || !rawTarget.closest) return rawTarget;
    return rawTarget.closest("button, a, [role='button'], [role='link'], [role='tab'], [role='menuitem'], input[type='submit'], input[type='button'], [data-rowhook], [data-tx-tag], [data-event]") || rawTarget;
  }

  // Passive click watcher using W3C Accessible Name & ARIA semantics (never blocks clicks)
  doc.addEventListener("click", function(ev) {
    var node = findInteractiveTarget(ev.target);
    if (!node || node.nodeType !== 1) return;
    var accName = getAccessibleName(node);
    var lowerName = accName.toLowerCase();
    var role = getAriaRole(node);
    var landmark = getLandmark(node);
    var ariaState = getAriaState(node);
    var matchedRule = null;

    for (var i = 0; i < CFG.listeners.length; i++) {
      var rule = CFG.listeners[i];
      if (!rule.enabled) continue;

      if (rule.triggers && rule.triggers.length) {
        for (var t = 0; t < rule.triggers.length; t++) {
          var tr = rule.triggers[t];
          if (tr.kind === "button_click" && tr.value && lowerName.indexOf(String(tr.value).toLowerCase()) !== -1) {
            matchedRule = rule;
            break;
          }
          if (tr.kind === "tag" && tr.value && node.closest && node.closest("[" + tr.value + "]")) {
            matchedRule = rule;
            break;
          }
        }
        if (matchedRule) break;
      }

      if (rule.type === "click") {
        if (rule.selector && node.closest) {
          try {
            if (node.closest(rule.selector)) {
              matchedRule = rule;
              break;
            }
          } catch (_e) {}
        }
        if (rule.buttonText && lowerName.indexOf(String(rule.buttonText).toLowerCase()) !== -1) {
          matchedRule = rule;
          break;
        }
      }

      if (rule.type === "tag_attribute" && rule.attributeName && node.closest) {
        var attrSel = rule.attributeValue
          ? "[" + rule.attributeName + '="' + String(rule.attributeValue).replace(/"/g, '\\"') + '"]'
          : "[" + rule.attributeName + "]";
        try {
          if (node.closest(attrSel)) {
            matchedRule = rule;
            break;
          }
        } catch (_e) {}
      }
    }

    if (matchedRule) {
      if (!allowRun(matchedRule)) return;
      var href = node.getAttribute ? node.getAttribute("href") : "";
      dispatch(matchedRule.eventName, mergePayload(matchedRule, href ? { link: href } : {}, node), {
        listener_type: matchedRule.type,
        listener_id: matchedRule.id,
        target_selector: matchedRule.buttonText || matchedRule.selector || matchedRule.attributeName || accName,
        target_text: matchedRule.captureText ? accName : "",
        accessible_name: matchedRule.captureText ? accName : "",
        aria_role: role,
        landmark: landmark,
        aria_state: ariaState,
        target_tag: node.tagName || ""
      });
      return;
    }

    if (CFG.autoCaptureClicks && accName) {
      if (role === "button" || role === "link" || role === "tab" || role === "menuitem") {
        var linkHref = node.getAttribute ? node.getAttribute("href") : "";
        var autoData = readAttrs(node, ["href"]);
        if (linkHref) autoData.link = linkHref;
        dispatch("button_clicked", autoData, {
          listener_type: "click",
          listener_id: "",
          target_selector: accName,
          target_text: accName,
          accessible_name: accName,
          aria_role: role,
          landmark: landmark,
          aria_state: ariaState,
          target_tag: node.tagName || ""
        });
      }
    }
  }, { capture: true, passive: true });

  // Passive form submit watcher
  doc.addEventListener("submit", function(ev) {
    var form = ev.target;
    if (!form) return;
    var formName = getAccessibleName(form) || (form.getAttribute && (form.getAttribute("name") || form.getAttribute("id"))) || "Form submitted";
    var landmark = getLandmark(form);
    var matchedRule = null;
    for (var i = 0; i < CFG.listeners.length; i++) {
      var rule = CFG.listeners[i];
      if (!rule.enabled) continue;
      if (rule.type === "submit") {
        if (!rule.selector || (form.matches && form.matches(rule.selector))) {
          matchedRule = rule;
          break;
        }
      }
    }
    if (matchedRule) {
      if (!allowRun(matchedRule)) return;
      var vals = matchedRule.captureFormFields ? readForm(form) : {};
      dispatch(matchedRule.eventName, mergePayload(matchedRule, vals, form), {
        listener_type: "submit",
        listener_id: matchedRule.id,
        target_selector: matchedRule.selector || "form",
        target_text: formName,
        accessible_name: formName,
        aria_role: "form",
        landmark: landmark,
        target_tag: "FORM"
      });
      return;
    }
    if (CFG.autoCaptureForms) {
      dispatch("form_submitted", readForm(form), {
        listener_type: "submit",
        listener_id: "",
        target_selector: "form",
        target_text: formName,
        accessible_name: formName,
        aria_role: "form",
        landmark: landmark,
        target_tag: "FORM"
      });
    }
  }, { capture: true, passive: true });

  // Page visit watcher
  function checkPageVisit() {
    var href = win.location ? win.location.href : "";
    var matched = false;
    for (var i = 0; i < CFG.listeners.length; i++) {
      var rule = CFG.listeners[i];
      if (!rule.enabled) continue;
      var hit = false;
      if (rule.type === "page_view" && matchesUrl(href, rule.urlMatchType || "contains", rule.urlPattern)) {
        hit = true;
      }
      if (!hit && rule.triggers && rule.triggers.length) {
        for (var t = 0; t < rule.triggers.length; t++) {
          var tr = rule.triggers[t];
          if (tr.kind === "page_visit" && matchesUrl(href, tr.urlMatchType || "contains", tr.value)) {
            hit = true;
            break;
          }
        }
      }
      if (hit && allowRun(rule)) {
        matched = true;
        dispatch(rule.eventName, mergePayload(rule, { referrer: doc.referrer || "" }, null), {
          listener_type: "page_view",
          listener_id: rule.id,
          target_selector: rule.urlPattern || href,
          target_text: doc.title || "",
          accessible_name: doc.title || href,
          aria_role: "document",
          landmark: "page"
        });
      }
    }
    if (!matched && CFG.autoCapturePageViews) {
      dispatch("page_visited", { referrer: doc.referrer || "" }, {
        listener_type: "page_view",
        listener_id: "",
        target_selector: href,
        target_text: doc.title || "",
        accessible_name: doc.title || href,
        aria_role: "document",
        landmark: "page"
      });
    }
  }

  if (doc.readyState === "loading") {
    doc.addEventListener("DOMContentLoaded", checkPageVisit, { once: true });
  } else {
    checkPageVisit();
  }
  win.addEventListener("popstate", checkPageVisit);
  win.addEventListener("hashchange", checkPageVisit);

  // Register custom browser events, change, and visibility rules
  for (var idx = 0; idx < CFG.listeners.length; idx++) {
    (function(rule) {
      if (!rule.enabled) return;
      if (rule.type === "custom_event" && (rule.customEventName || rule.eventName)) {
        var evtName = rule.customEventName || rule.eventName;
        win.addEventListener(evtName, function(ev) {
          if (!allowRun(rule)) return;
          var detail = ev && ev.detail !== undefined ? ev.detail : {};
          var base = detail && typeof detail === "object" ? detail : { detail: detail };
          dispatch(rule.eventName || evtName, mergePayload(rule, base, null), {
            listener_type: "custom_event",
            listener_id: rule.id,
            target_selector: evtName,
            accessible_name: rule.name || evtName,
            aria_role: "application"
          });
        });
      }
      if (rule.type === "change" && rule.selector) {
        doc.addEventListener("change", function(ev) {
          var el = ev.target && ev.target.matches && ev.target.matches(rule.selector) ? ev.target : null;
          if (!el || !allowRun(rule)) return;
          if (String(el.type || "").toLowerCase() === "password") return;
          var val = String(el.type || "").toLowerCase() === "checkbox" ? Boolean(el.checked) : el.value;
          var acc = getAccessibleName(el);
          dispatch(rule.eventName, mergePayload(rule, { field: el.name || el.id || acc, value: val }, el), {
            listener_type: "change",
            listener_id: rule.id,
            target_selector: rule.selector,
            target_text: acc,
            accessible_name: acc,
            aria_role: getAriaRole(el),
            landmark: getLandmark(el),
            target_tag: el.tagName || ""
          });
        }, { capture: true, passive: true });
      }
      if (rule.type === "visibility") {
        var pctTarget = Number(rule.scrollThreshold) || 50;
        win.addEventListener("scroll", function() {
          var scrollHeight = doc.documentElement.scrollHeight - win.innerHeight;
          if (scrollHeight <= 0) return;
          var pct = Math.round((win.scrollY / scrollHeight) * 100);
          if (pct < pctTarget || !allowRun(rule)) return;
          dispatch(rule.eventName, mergePayload(rule, { scroll_percent: pct }, null), {
            listener_type: "visibility",
            listener_id: rule.id,
            target_selector: "Scroll " + pctTarget + "%",
            accessible_name: "Scrolled " + pctTarget + "%",
            aria_role: "document",
            landmark: "page"
          });
        }, { passive: true });
      }
    })(CFG.listeners[idx]);
  }

  var api = {
    send: function(eventName, payload) {
      return api.emit(eventName, payload);
    },
    emit: function(eventName, payload) {
      var name = String(eventName || "");
      var matched = null;
      for (var k = 0; k < CFG.listeners.length; k++) {
        if (CFG.listeners[k].eventName === name || CFG.listeners[k].customEventName === name) {
          matched = CFG.listeners[k];
          break;
        }
      }
      if (!matched && !CFG.acceptAnyEvent) {
        if (CFG.consoleErrors && win.console) {
          win.console.error("[" + CFG.globalName + "] Unlisted event skipped:", name);
        }
        return Promise.reject(new Error("Unlisted event skipped by configuration: " + name));
      }
      var finalPayload = matched ? mergePayload(matched, payload || {}, null) : (payload || {});
      return dispatch(name, finalPayload, {
        listener_type: matched ? matched.type : "api",
        listener_id: matched ? matched.id : "",
        target_selector: name,
        accessible_name: matched ? matched.name : name,
        aria_role: "application"
      });
    },
    fire: function(eventName, payload) {
      return api.emit(eventName, payload);
    },
    endpoint: CFG.endpoint
  };

  win[CFG.globalName] = api;
})(window, document);`;
}

export function buildExternalScriptTag(appOrigin: string, placement: 'head' | 'body'): string {
  const cleanOrigin = appOrigin.replace(/\/+$/, '');
  if (placement === 'head') {
    return `<script src="${cleanOrigin}/embed.js" defer></script>`;
  }
  return `<script src="${cleanOrigin}/embed.js"></script>`;
}

export function buildInlineHtmlSnippet(config: PlatformConfig, appOrigin: string): string {
  return `<script>\n${buildEmbedScript(config, appOrigin)}\n</script>`;
}

export function buildAppsScriptBridge(columns: SheetColumnMapping[], sheetName: string): string {
  const targetTab = sheetName.trim() || 'Transactions';
  const columnDefs = JSON.stringify(columns.map((c) => ({ header: c.header, source: c.source })), null, 2);

  return `// Append-Only Google Apps Script Bridge
// In your Google Sheet: Extensions > Apps Script > Paste this > Deploy > New Deployment > Web App
// Execute as: Me | Who has access: Anyone

var TARGET_SHEET_NAME = ${JSON.stringify(targetTab)};
var COLUMNS = ${columnDefs};

function readField(envelope, source) {
  var payload = envelope.payload && typeof envelope.payload === 'object' ? envelope.payload : {};
  var direct = {
    transaction_id: envelope.transaction_id || Utilities.getUuid(),
    timestamp_iso: envelope.timestamp_iso || new Date().toISOString(),
    event_name: envelope.event_name || 'unnamed_event',
    accessible_name: envelope.accessible_name || envelope.target_text || '',
    aria_role: envelope.aria_role || '',
    landmark: envelope.landmark || '',
    action_label: envelope.action_label || envelope.event_name || '',
    listener_type: envelope.listener_type || 'direct',
    listener_id: envelope.listener_id || '',
    page_url: envelope.page_url || '',
    page_title: envelope.page_title || '',
    target_selector: envelope.target_selector || '',
    target_text: envelope.accessible_name || envelope.target_text || '',
    target_tag: envelope.target_tag || '',
    origin: envelope.origin || '',
    payload_json: JSON.stringify(payload)
  };
  if (Object.prototype.hasOwnProperty.call(direct, source)) {
    return direct[source];
  }
  var path = source.indexOf('payload.') === 0 ? source.slice(8) : source;
  var parts = path.split('.');
  var cur = payload;
  for (var i = 0; i < parts.length; i++) {
    if (cur === null || cur === undefined || typeof cur !== 'object') return '';
    cur = cur[parts[i]];
  }
  if (cur === null || cur === undefined) return '';
  return typeof cur === 'object' ? JSON.stringify(cur) : String(cur);
}

function doPost(e) {
  try {
    var envelope = JSON.parse(e.postData.contents);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(TARGET_SHEET_NAME) || ss.getSheets()[0];
    var row = COLUMNS.map(function(col) { return readField(envelope, col.source); });
    sheet.appendRow(row);
    var lastRow = sheet.getLastRow();
    return ContentService.createTextOutput(JSON.stringify({
      ok: true,
      updatedRange: sheet.getName() + '!A' + lastRow,
      transaction_id: envelope.transaction_id || ''
    })).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({
      ok: false,
      error: String(err && err.message ? err.message : err)
    })).setMimeType(ContentService.MimeType.JSON);
  }
}`;
}
