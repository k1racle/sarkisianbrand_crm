import process from 'node:process';globalThis._importMeta_=globalThis._importMeta_||{url:"file:///_entry.js",env:process.env};import { createHead as createHead$1 } from 'unhead/server';
import { u as unref } from './vue.mjs';
import { DeprecationsPlugin } from 'unhead/legacy';
import { PromisesPlugin, TemplateParamsPlugin, AliasSortingPlugin } from 'unhead/plugins';
import http from 'node:http';
import https from 'node:https';
import { EventEmitter } from 'node:events';
import { Buffer as Buffer$1 } from 'node:buffer';
import { promises, existsSync } from 'node:fs';
import { resolve as resolve$1, dirname as dirname$1, join } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const suspectProtoRx = /"(?:_|\\u0{2}5[Ff]){2}(?:p|\\u0{2}70)(?:r|\\u0{2}72)(?:o|\\u0{2}6[Ff])(?:t|\\u0{2}74)(?:o|\\u0{2}6[Ff])(?:_|\\u0{2}5[Ff]){2}"\s*:/;
const suspectConstructorRx = /"(?:c|\\u0063)(?:o|\\u006[Ff])(?:n|\\u006[Ee])(?:s|\\u0073)(?:t|\\u0074)(?:r|\\u0072)(?:u|\\u0075)(?:c|\\u0063)(?:t|\\u0074)(?:o|\\u006[Ff])(?:r|\\u0072)"\s*:/;
const JsonSigRx = /^\s*["[{]|^\s*-?\d{1,16}(\.\d{1,17})?([Ee][+-]?\d+)?\s*$/;
function jsonParseTransform(key, value) {
  if (key === "__proto__" || key === "constructor" && value && typeof value === "object" && "prototype" in value) {
    warnKeyDropped(key);
    return;
  }
  return value;
}
function warnKeyDropped(key) {
  console.warn(`[destr] Dropping "${key}" key to prevent prototype pollution.`);
}
function destr(value, options = {}) {
  if (typeof value !== "string") {
    return value;
  }
  if (value[0] === '"' && value[value.length - 1] === '"' && value.indexOf("\\") === -1) {
    return value.slice(1, -1);
  }
  const _value = value.trim();
  if (_value.length <= 9) {
    switch (_value.toLowerCase()) {
      case "true": {
        return true;
      }
      case "false": {
        return false;
      }
      case "undefined": {
        return void 0;
      }
      case "null": {
        return null;
      }
      case "nan": {
        return Number.NaN;
      }
      case "infinity": {
        return Number.POSITIVE_INFINITY;
      }
      case "-infinity": {
        return Number.NEGATIVE_INFINITY;
      }
    }
  }
  if (!JsonSigRx.test(value)) {
    if (options.strict) {
      throw new SyntaxError("[destr] Invalid JSON");
    }
    return value;
  }
  try {
    if (suspectProtoRx.test(value) || suspectConstructorRx.test(value)) {
      if (options.strict) {
        throw new Error("[destr] Possible prototype pollution");
      }
      return JSON.parse(value, jsonParseTransform);
    }
    return JSON.parse(value);
  } catch (error) {
    if (options.strict) {
      throw error;
    }
    return value;
  }
}

const HASH_RE$1 = /#/g;
const AMPERSAND_RE = /&/g;
const SLASH_RE = /\//g;
const EQUAL_RE = /=/g;
const PLUS_RE = /\+/g;
const ENC_CARET_RE = /%5e/gi;
const ENC_BACKTICK_RE = /%60/gi;
const ENC_PIPE_RE$1 = /%7c/gi;
const ENC_SPACE_RE = /%20/gi;
const ENC_SLASH_RE = /%2f/gi;
function encode(text) {
  return encodeURI("" + text).replace(ENC_PIPE_RE$1, "|");
}
function encodeQueryValue(input) {
  return encode(typeof input === "string" ? input : JSON.stringify(input)).replace(PLUS_RE, "%2B").replace(ENC_SPACE_RE, "+").replace(HASH_RE$1, "%23").replace(AMPERSAND_RE, "%26").replace(ENC_BACKTICK_RE, "`").replace(ENC_CARET_RE, "^").replace(SLASH_RE, "%2F");
}
function encodeQueryKey(text) {
  return encodeQueryValue(text).replace(EQUAL_RE, "%3D");
}
function decode$2(text = "") {
  try {
    return decodeURIComponent("" + text);
  } catch {
    return "" + text;
  }
}
function decodePath(text) {
  return decode$2(text.replace(ENC_SLASH_RE, "%252F"));
}
function decodeQueryKey(text) {
  return decode$2(text.replace(PLUS_RE, " "));
}
function decodeQueryValue(text) {
  return decode$2(text.replace(PLUS_RE, " "));
}

function parseQuery(parametersString = "") {
  const object = /* @__PURE__ */ Object.create(null);
  if (parametersString[0] === "?") {
    parametersString = parametersString.slice(1);
  }
  for (const parameter of parametersString.split("&")) {
    const s = parameter.match(/([^=]+)=?(.*)/) || [];
    if (s.length < 2) {
      continue;
    }
    const key = decodeQueryKey(s[1]);
    if (key === "__proto__" || key === "constructor") {
      continue;
    }
    const value = decodeQueryValue(s[2] || "");
    if (object[key] === void 0) {
      object[key] = value;
    } else if (Array.isArray(object[key])) {
      object[key].push(value);
    } else {
      object[key] = [object[key], value];
    }
  }
  return object;
}
function encodeQueryItem(key, value) {
  if (typeof value === "number" || typeof value === "boolean") {
    value = String(value);
  }
  if (!value) {
    return encodeQueryKey(key);
  }
  if (Array.isArray(value)) {
    return value.map(
      (_value) => `${encodeQueryKey(key)}=${encodeQueryValue(_value)}`
    ).join("&");
  }
  return `${encodeQueryKey(key)}=${encodeQueryValue(value)}`;
}
function stringifyQuery(query) {
  return Object.keys(query).filter((k) => query[k] !== void 0).map((k) => encodeQueryItem(k, query[k])).filter(Boolean).join("&");
}

const PROTOCOL_STRICT_REGEX = /^[\s\w\0+.-]{2,}:([/\\]{1,2})/;
const PROTOCOL_REGEX = /^[\s\w\0+.-]{2,}:([/\\]{2})?/;
const PROTOCOL_RELATIVE_REGEX = /^([/\\]\s*){2,}[^/\\]/;
const PROTOCOL_SCRIPT_RE = /^[\s\0]*(blob|data|javascript|vbscript):$/i;
const TRAILING_SLASH_RE = /\/$|\/\?|\/#/;
const JOIN_LEADING_SLASH_RE = /^\.?\//;
function hasProtocol(inputString, opts = {}) {
  if (typeof opts === "boolean") {
    opts = { acceptRelative: opts };
  }
  if (opts.strict) {
    return PROTOCOL_STRICT_REGEX.test(inputString);
  }
  return PROTOCOL_REGEX.test(inputString) || (opts.acceptRelative ? PROTOCOL_RELATIVE_REGEX.test(inputString) : false);
}
function isScriptProtocol(protocol) {
  return !!protocol && PROTOCOL_SCRIPT_RE.test(protocol);
}
function hasTrailingSlash(input = "", respectQueryAndFragment) {
  if (!respectQueryAndFragment) {
    return input.endsWith("/");
  }
  return TRAILING_SLASH_RE.test(input);
}
function withoutTrailingSlash(input = "", respectQueryAndFragment) {
  if (!respectQueryAndFragment) {
    return (hasTrailingSlash(input) ? input.slice(0, -1) : input) || "/";
  }
  if (!hasTrailingSlash(input, true)) {
    return input || "/";
  }
  let path = input;
  let fragment = "";
  const fragmentIndex = input.indexOf("#");
  if (fragmentIndex !== -1) {
    path = input.slice(0, fragmentIndex);
    fragment = input.slice(fragmentIndex);
  }
  const [s0, ...s] = path.split("?");
  const cleanPath = s0.endsWith("/") ? s0.slice(0, -1) : s0;
  return (cleanPath || "/") + (s.length > 0 ? `?${s.join("?")}` : "") + fragment;
}
function withTrailingSlash(input = "", respectQueryAndFragment) {
  if (!respectQueryAndFragment) {
    return input.endsWith("/") ? input : input + "/";
  }
  if (hasTrailingSlash(input, true)) {
    return input || "/";
  }
  let path = input;
  let fragment = "";
  const fragmentIndex = input.indexOf("#");
  if (fragmentIndex !== -1) {
    path = input.slice(0, fragmentIndex);
    fragment = input.slice(fragmentIndex);
    if (!path) {
      return fragment;
    }
  }
  const [s0, ...s] = path.split("?");
  return s0 + "/" + (s.length > 0 ? `?${s.join("?")}` : "") + fragment;
}
function hasLeadingSlash(input = "") {
  return input.startsWith("/");
}
function withLeadingSlash(input = "") {
  return hasLeadingSlash(input) ? input : "/" + input;
}
function withBase(input, base) {
  if (isEmptyURL(base) || hasProtocol(input)) {
    return input;
  }
  const _base = withoutTrailingSlash(base);
  if (input.startsWith(_base)) {
    const nextChar = input[_base.length];
    if (!nextChar || nextChar === "/" || nextChar === "?") {
      return input;
    }
  }
  return joinURL(_base, input);
}
function withoutBase(input, base) {
  if (isEmptyURL(base)) {
    return input;
  }
  const _base = withoutTrailingSlash(base);
  if (!input.startsWith(_base)) {
    return input;
  }
  const nextChar = input[_base.length];
  if (nextChar && nextChar !== "/" && nextChar !== "?") {
    return input;
  }
  const trimmed = input.slice(_base.length).replace(/^\/+/, "");
  return "/" + trimmed;
}
function withQuery(input, query) {
  const parsed = parseURL(input);
  const mergedQuery = { ...parseQuery(parsed.search), ...query };
  parsed.search = stringifyQuery(mergedQuery);
  return stringifyParsedURL(parsed);
}
function getQuery(input) {
  return parseQuery(parseURL(input).search);
}
function isEmptyURL(url) {
  return !url || url === "/";
}
function isNonEmptyURL(url) {
  return url && url !== "/";
}
function joinURL(base, ...input) {
  let url = base || "";
  for (const segment of input.filter((url2) => isNonEmptyURL(url2))) {
    if (url) {
      const _segment = segment.replace(JOIN_LEADING_SLASH_RE, "");
      url = withTrailingSlash(url) + _segment;
    } else {
      url = segment;
    }
  }
  return url;
}
function joinRelativeURL(..._input) {
  const JOIN_SEGMENT_SPLIT_RE = /\/(?!\/)/;
  const input = _input.filter(Boolean);
  const segments = [];
  let segmentsDepth = 0;
  for (const i of input) {
    if (!i || i === "/") {
      continue;
    }
    for (const [sindex, s] of i.split(JOIN_SEGMENT_SPLIT_RE).entries()) {
      if (!s || s === ".") {
        continue;
      }
      if (s === "..") {
        if (segments.length === 1 && hasProtocol(segments[0])) {
          continue;
        }
        segments.pop();
        segmentsDepth--;
        continue;
      }
      if (sindex === 1 && segments[segments.length - 1]?.endsWith(":/")) {
        segments[segments.length - 1] += "/" + s;
        continue;
      }
      segments.push(s);
      segmentsDepth++;
    }
  }
  let url = segments.join("/");
  if (segmentsDepth >= 0) {
    if (input[0]?.startsWith("/") && !url.startsWith("/")) {
      url = "/" + url;
    } else if (input[0]?.startsWith("./") && !url.startsWith("./")) {
      url = "./" + url;
    }
  } else {
    url = "../".repeat(-1 * segmentsDepth) + url;
  }
  if (input[input.length - 1]?.endsWith("/") && !url.endsWith("/")) {
    url += "/";
  }
  return url;
}

const protocolRelative = Symbol.for("ufo:protocolRelative");
function parseURL(input = "", defaultProto) {
  const _specialProtoMatch = input.match(
    /^[\s\0]*(blob:|data:|javascript:|vbscript:)(.*)/i
  );
  if (_specialProtoMatch) {
    const [, _proto, _pathname = ""] = _specialProtoMatch;
    return {
      protocol: _proto.toLowerCase(),
      pathname: _pathname,
      href: _proto + _pathname,
      auth: "",
      host: "",
      search: "",
      hash: ""
    };
  }
  if (!hasProtocol(input, { acceptRelative: true })) {
    return parsePath(input);
  }
  const [, protocol = "", auth, hostAndPath = ""] = input.replace(/\\/g, "/").match(/^[\s\0]*([\w+.-]{2,}:)?\/\/([^/@]+@)?(.*)/) || [];
  let [, host = "", path = ""] = hostAndPath.match(/([^#/?]*)(.*)?/) || [];
  if (protocol === "file:") {
    path = path.replace(/\/(?=[A-Za-z]:)/, "");
  }
  const { pathname, search, hash } = parsePath(path);
  return {
    protocol: protocol.toLowerCase(),
    auth: auth ? auth.slice(0, Math.max(0, auth.length - 1)) : "",
    host,
    pathname,
    search,
    hash,
    [protocolRelative]: !protocol
  };
}
function parsePath(input = "") {
  const [pathname = "", search = "", hash = ""] = (input.match(/([^#?]*)(\?[^#]*)?(#.*)?/) || []).splice(1);
  return {
    pathname,
    search,
    hash
  };
}
function stringifyParsedURL(parsed) {
  const pathname = parsed.pathname || "";
  const search = parsed.search ? (parsed.search.startsWith("?") ? "" : "?") + parsed.search : "";
  const hash = parsed.hash || "";
  const auth = parsed.auth ? parsed.auth + "@" : "";
  const host = parsed.host || "";
  const proto = parsed.protocol || parsed[protocolRelative] ? (parsed.protocol || "") + "//" : "";
  return proto + auth + host + pathname + search + hash;
}

const NullObject$1 = /* @__PURE__ */ (() => {
  const C = function() {
  };
  C.prototype = /* @__PURE__ */ Object.create(null);
  return C;
})();
function parse$1(str, options) {
  if (typeof str !== "string") {
    throw new TypeError("argument str must be a string");
  }
  const obj = new NullObject$1();
  const opt = {};
  const dec = opt.decode || decode$1;
  let index = 0;
  while (index < str.length) {
    const eqIdx = str.indexOf("=", index);
    if (eqIdx === -1) {
      break;
    }
    let endIdx = str.indexOf(";", index);
    if (endIdx === -1) {
      endIdx = str.length;
    } else if (endIdx < eqIdx) {
      index = str.lastIndexOf(";", eqIdx - 1) + 1;
      continue;
    }
    const key = str.slice(index, eqIdx).trim();
    if (opt?.filter && !opt?.filter(key)) {
      index = endIdx + 1;
      continue;
    }
    if (void 0 === obj[key]) {
      let val = str.slice(eqIdx + 1, endIdx).trim();
      if (val.codePointAt(0) === 34) {
        val = val.slice(1, -1);
      }
      obj[key] = tryDecode(val, dec);
    }
    index = endIdx + 1;
  }
  return obj;
}
function decode$1(str) {
  return str.includes("%") ? decodeURIComponent(str) : str;
}
function tryDecode(str, decode2) {
  try {
    return decode2(str);
  } catch {
    return str;
  }
}

const fieldContentRegExp = /^[\u0009\u0020-\u007E\u0080-\u00FF]+$/;
function serialize$3(name, value, options) {
  const opt = options || {};
  const enc = opt.encode || encodeURIComponent;
  if (typeof enc !== "function") {
    throw new TypeError("option encode is invalid");
  }
  if (!fieldContentRegExp.test(name)) {
    throw new TypeError("argument name is invalid");
  }
  const encodedValue = enc(value);
  if (encodedValue && !fieldContentRegExp.test(encodedValue)) {
    throw new TypeError("argument val is invalid");
  }
  let str = name + "=" + encodedValue;
  if (void 0 !== opt.maxAge && opt.maxAge !== null) {
    const maxAge = opt.maxAge - 0;
    if (Number.isNaN(maxAge) || !Number.isFinite(maxAge)) {
      throw new TypeError("option maxAge is invalid");
    }
    str += "; Max-Age=" + Math.floor(maxAge);
  }
  if (opt.domain) {
    if (!fieldContentRegExp.test(opt.domain)) {
      throw new TypeError("option domain is invalid");
    }
    str += "; Domain=" + opt.domain;
  }
  if (opt.path) {
    if (!fieldContentRegExp.test(opt.path)) {
      throw new TypeError("option path is invalid");
    }
    str += "; Path=" + opt.path;
  }
  if (opt.expires) {
    if (!isDate$1(opt.expires) || Number.isNaN(opt.expires.valueOf())) {
      throw new TypeError("option expires is invalid");
    }
    str += "; Expires=" + opt.expires.toUTCString();
  }
  if (opt.httpOnly) {
    str += "; HttpOnly";
  }
  if (opt.secure) {
    str += "; Secure";
  }
  if (opt.priority) {
    const priority = typeof opt.priority === "string" ? opt.priority.toLowerCase() : opt.priority;
    switch (priority) {
      case "low": {
        str += "; Priority=Low";
        break;
      }
      case "medium": {
        str += "; Priority=Medium";
        break;
      }
      case "high": {
        str += "; Priority=High";
        break;
      }
      default: {
        throw new TypeError("option priority is invalid");
      }
    }
  }
  if (opt.sameSite) {
    const sameSite = typeof opt.sameSite === "string" ? opt.sameSite.toLowerCase() : opt.sameSite;
    switch (sameSite) {
      case true: {
        str += "; SameSite=Strict";
        break;
      }
      case "lax": {
        str += "; SameSite=Lax";
        break;
      }
      case "strict": {
        str += "; SameSite=Strict";
        break;
      }
      case "none": {
        str += "; SameSite=None";
        break;
      }
      default: {
        throw new TypeError("option sameSite is invalid");
      }
    }
  }
  if (opt.partitioned) {
    str += "; Partitioned";
  }
  return str;
}
function isDate$1(val) {
  return Object.prototype.toString.call(val) === "[object Date]" || val instanceof Date;
}

function parseSetCookie$1(setCookieValue, options) {
  const parts = (setCookieValue || "").split(";").filter((str) => typeof str === "string" && !!str.trim());
  const nameValuePairStr = parts.shift() || "";
  const parsed = _parseNameValuePair(nameValuePairStr);
  const name = parsed.name;
  let value = parsed.value;
  try {
    value = options?.decode === false ? value : (options?.decode || decodeURIComponent)(value);
  } catch {
  }
  const cookie = {
    name,
    value
  };
  for (const part of parts) {
    const sides = part.split("=");
    const partKey = (sides.shift() || "").trimStart().toLowerCase();
    const partValue = sides.join("=");
    switch (partKey) {
      case "expires": {
        cookie.expires = new Date(partValue);
        break;
      }
      case "max-age": {
        cookie.maxAge = Number.parseInt(partValue, 10);
        break;
      }
      case "secure": {
        cookie.secure = true;
        break;
      }
      case "httponly": {
        cookie.httpOnly = true;
        break;
      }
      case "samesite": {
        cookie.sameSite = partValue;
        break;
      }
      default: {
        cookie[partKey] = partValue;
      }
    }
  }
  return cookie;
}
function _parseNameValuePair(nameValuePairStr) {
  let name = "";
  let value = "";
  const nameValueArr = nameValuePairStr.split("=");
  if (nameValueArr.length > 1) {
    name = nameValueArr.shift();
    value = nameValueArr.join("=");
  } else {
    value = nameValuePairStr;
  }
  return { name, value };
}

const NODE_TYPES = {
  NORMAL: 0,
  WILDCARD: 1,
  PLACEHOLDER: 2
};

function createRouter$1(options = {}) {
  const ctx = {
    options,
    rootNode: createRadixNode(),
    staticRoutesMap: {}
  };
  const normalizeTrailingSlash = (p) => options.strictTrailingSlash ? p : p.replace(/\/$/, "") || "/";
  if (options.routes) {
    for (const path in options.routes) {
      insert(ctx, normalizeTrailingSlash(path), options.routes[path]);
    }
  }
  return {
    ctx,
    lookup: (path) => lookup(ctx, normalizeTrailingSlash(path)),
    insert: (path, data) => insert(ctx, normalizeTrailingSlash(path), data),
    remove: (path) => remove(ctx, normalizeTrailingSlash(path))
  };
}
function lookup(ctx, path) {
  const staticPathNode = ctx.staticRoutesMap[path];
  if (staticPathNode) {
    return staticPathNode.data;
  }
  const sections = path.split("/");
  const params = {};
  let paramsFound = false;
  let wildcardNode = null;
  let node = ctx.rootNode;
  let wildCardParam = null;
  for (let i = 0; i < sections.length; i++) {
    const section = sections[i];
    if (node.wildcardChildNode !== null) {
      wildcardNode = node.wildcardChildNode;
      wildCardParam = sections.slice(i).join("/");
    }
    const nextNode = node.children.get(section);
    if (nextNode === void 0) {
      if (node && node.placeholderChildren.length > 1) {
        const remaining = sections.length - i;
        node = node.placeholderChildren.find((c) => c.maxDepth === remaining) || null;
      } else {
        node = node.placeholderChildren[0] || null;
      }
      if (!node) {
        break;
      }
      if (node.paramName) {
        params[node.paramName] = section;
      }
      paramsFound = true;
    } else {
      node = nextNode;
    }
  }
  if ((node === null || node.data === null) && wildcardNode !== null) {
    node = wildcardNode;
    params[node.paramName || "_"] = wildCardParam;
    paramsFound = true;
  }
  if (!node) {
    return null;
  }
  if (paramsFound) {
    return {
      ...node.data,
      params: paramsFound ? params : void 0
    };
  }
  return node.data;
}
function insert(ctx, path, data) {
  let isStaticRoute = true;
  const sections = path.split("/");
  let node = ctx.rootNode;
  let _unnamedPlaceholderCtr = 0;
  const matchedNodes = [node];
  for (const section of sections) {
    let childNode;
    if (childNode = node.children.get(section)) {
      node = childNode;
    } else {
      const type = getNodeType(section);
      childNode = createRadixNode({ type, parent: node });
      node.children.set(section, childNode);
      if (type === NODE_TYPES.PLACEHOLDER) {
        childNode.paramName = section === "*" ? `_${_unnamedPlaceholderCtr++}` : section.slice(1);
        node.placeholderChildren.push(childNode);
        isStaticRoute = false;
      } else if (type === NODE_TYPES.WILDCARD) {
        node.wildcardChildNode = childNode;
        childNode.paramName = section.slice(
          3
          /* "**:" */
        ) || "_";
        isStaticRoute = false;
      }
      matchedNodes.push(childNode);
      node = childNode;
    }
  }
  for (const [depth, node2] of matchedNodes.entries()) {
    node2.maxDepth = Math.max(matchedNodes.length - depth, node2.maxDepth || 0);
  }
  node.data = data;
  if (isStaticRoute === true) {
    ctx.staticRoutesMap[path] = node;
  }
  return node;
}
function remove(ctx, path) {
  let success = false;
  const sections = path.split("/");
  let node = ctx.rootNode;
  for (const section of sections) {
    node = node.children.get(section);
    if (!node) {
      return success;
    }
  }
  if (node.data) {
    const lastSection = sections.at(-1) || "";
    node.data = null;
    if (Object.keys(node.children).length === 0 && node.parent) {
      node.parent.children.delete(lastSection);
      node.parent.wildcardChildNode = null;
      node.parent.placeholderChildren = [];
    }
    success = true;
  }
  return success;
}
function createRadixNode(options = {}) {
  return {
    type: options.type || NODE_TYPES.NORMAL,
    maxDepth: 0,
    parent: options.parent || null,
    children: /* @__PURE__ */ new Map(),
    data: options.data || null,
    paramName: options.paramName || null,
    wildcardChildNode: null,
    placeholderChildren: []
  };
}
function getNodeType(str) {
  if (str.startsWith("**")) {
    return NODE_TYPES.WILDCARD;
  }
  if (str[0] === ":" || str === "*") {
    return NODE_TYPES.PLACEHOLDER;
  }
  return NODE_TYPES.NORMAL;
}

function toRouteMatcher(router) {
  const table = _routerNodeToTable("", router.ctx.rootNode);
  return _createMatcher(table, router.ctx.options.strictTrailingSlash);
}
function _createMatcher(table, strictTrailingSlash) {
  return {
    ctx: { table },
    matchAll: (path) => _matchRoutes(path, table, strictTrailingSlash)
  };
}
function _createRouteTable() {
  return {
    static: /* @__PURE__ */ new Map(),
    wildcard: /* @__PURE__ */ new Map(),
    dynamic: /* @__PURE__ */ new Map()
  };
}
function _matchRoutes(path, table, strictTrailingSlash) {
  if (strictTrailingSlash !== true && path.endsWith("/")) {
    path = path.slice(0, -1) || "/";
  }
  const matches = [];
  for (const [key, value] of _sortRoutesMap(table.wildcard)) {
    if (path === key || path.startsWith(key + "/")) {
      matches.push(value);
    }
  }
  for (const [key, value] of _sortRoutesMap(table.dynamic)) {
    if (path.startsWith(key + "/")) {
      const subPath = "/" + path.slice(key.length).split("/").splice(2).join("/");
      matches.push(..._matchRoutes(subPath, value));
    }
  }
  const staticMatch = table.static.get(path);
  if (staticMatch) {
    matches.push(staticMatch);
  }
  return matches.filter(Boolean);
}
function _sortRoutesMap(m) {
  return [...m.entries()].sort((a, b) => a[0].length - b[0].length);
}
function _routerNodeToTable(initialPath, initialNode) {
  const table = _createRouteTable();
  function _addNode(path, node) {
    if (path) {
      if (node.type === NODE_TYPES.NORMAL && !(path.includes("*") || path.includes(":"))) {
        if (node.data) {
          table.static.set(path, node.data);
        }
      } else if (node.type === NODE_TYPES.WILDCARD) {
        table.wildcard.set(path.replace("/**", ""), node.data);
      } else if (node.type === NODE_TYPES.PLACEHOLDER) {
        const subTable = _routerNodeToTable("", node);
        if (node.data) {
          subTable.static.set("/", node.data);
        }
        table.dynamic.set(path.replace(/\/\*|\/:\w+/, ""), subTable);
        return;
      }
    }
    for (const [childPath, child] of node.children.entries()) {
      _addNode(`${path}/${childPath}`.replace("//", "/"), child);
    }
  }
  _addNode(initialPath, initialNode);
  return table;
}

function isPlainObject(value) {
  if (value === null || typeof value !== "object") {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== null && prototype !== Object.prototype && Object.getPrototypeOf(prototype) !== null) {
    return false;
  }
  if (Symbol.iterator in value) {
    return false;
  }
  if (Symbol.toStringTag in value) {
    return Object.prototype.toString.call(value) === "[object Module]";
  }
  return true;
}

function _defu(baseObject, defaults, namespace = ".", merger) {
  if (!isPlainObject(defaults)) {
    return _defu(baseObject, {}, namespace, merger);
  }
  const object = { ...defaults };
  for (const key of Object.keys(baseObject)) {
    if (key === "__proto__" || key === "constructor") {
      continue;
    }
    const value = baseObject[key];
    if (value === null || value === void 0) {
      continue;
    }
    if (merger && merger(object, key, value, namespace)) {
      continue;
    }
    if (Array.isArray(value) && Array.isArray(object[key])) {
      object[key] = [...value, ...object[key]];
    } else if (isPlainObject(value) && isPlainObject(object[key])) {
      object[key] = _defu(
        value,
        object[key],
        (namespace ? `${namespace}.` : "") + key.toString(),
        merger
      );
    } else {
      object[key] = value;
    }
  }
  return object;
}
function createDefu(merger) {
  return (...arguments_) => (
    // eslint-disable-next-line unicorn/no-array-reduce
    arguments_.reduce((p, c) => _defu(p, c, "", merger), {})
  );
}
const defu = createDefu();
const defuFn = createDefu((object, key, currentValue) => {
  if (object[key] !== void 0 && typeof currentValue === "function") {
    object[key] = currentValue(object[key]);
    return true;
  }
});

function o(n){throw new Error(`${n} is not implemented yet!`)}let i$1 = class i extends EventEmitter{__unenv__={};readableEncoding=null;readableEnded=true;readableFlowing=false;readableHighWaterMark=0;readableLength=0;readableObjectMode=false;readableAborted=false;readableDidRead=false;closed=false;errored=null;readable=false;destroyed=false;static from(e,t){return new i(t)}constructor(e){super();}_read(e){}read(e){}setEncoding(e){return this}pause(){return this}resume(){return this}isPaused(){return  true}unpipe(e){return this}unshift(e,t){}wrap(e){return this}push(e,t){return  false}_destroy(e,t){this.removeAllListeners();}destroy(e){return this.destroyed=true,this._destroy(e),this}pipe(e,t){return {}}compose(e,t){throw new Error("Method not implemented.")}[Symbol.asyncDispose](){return this.destroy(),Promise.resolve()}async*[Symbol.asyncIterator](){throw o("Readable.asyncIterator")}iterator(e){throw o("Readable.iterator")}map(e,t){throw o("Readable.map")}filter(e,t){throw o("Readable.filter")}forEach(e,t){throw o("Readable.forEach")}reduce(e,t,r){throw o("Readable.reduce")}find(e,t){throw o("Readable.find")}findIndex(e,t){throw o("Readable.findIndex")}some(e,t){throw o("Readable.some")}toArray(e){throw o("Readable.toArray")}every(e,t){throw o("Readable.every")}flatMap(e,t){throw o("Readable.flatMap")}drop(e,t){throw o("Readable.drop")}take(e,t){throw o("Readable.take")}asIndexedPairs(e){throw o("Readable.asIndexedPairs")}};let l$1 = class l extends EventEmitter{__unenv__={};writable=true;writableEnded=false;writableFinished=false;writableHighWaterMark=0;writableLength=0;writableObjectMode=false;writableCorked=0;closed=false;errored=null;writableNeedDrain=false;writableAborted=false;destroyed=false;_data;_encoding="utf8";constructor(e){super();}pipe(e,t){return {}}_write(e,t,r){if(this.writableEnded){r&&r();return}if(this._data===void 0)this._data=e;else {const s=typeof this._data=="string"?Buffer$1.from(this._data,this._encoding||t||"utf8"):this._data,a=typeof e=="string"?Buffer$1.from(e,t||this._encoding||"utf8"):e;this._data=Buffer$1.concat([s,a]);}this._encoding=t,r&&r();}_writev(e,t){}_destroy(e,t){}_final(e){}write(e,t,r){const s=typeof t=="string"?this._encoding:"utf8",a=typeof t=="function"?t:typeof r=="function"?r:void 0;return this._write(e,s,a),true}setDefaultEncoding(e){return this}end(e,t,r){const s=typeof e=="function"?e:typeof t=="function"?t:typeof r=="function"?r:void 0;if(this.writableEnded)return s&&s(),this;const a=e===s?void 0:e;if(a){const u=t===s?void 0:t;this.write(a,u);}return this.writableEnded=true,this.writableFinished=true,this.emit("close"),this.emit("finish"),s&&s(),this}cork(){}uncork(){}destroy(e){return this.destroyed=true,delete this._data,this.removeAllListeners(),this}compose(e,t){throw new Error("Method not implemented.")}[Symbol.asyncDispose](){return Promise.resolve()}};const c=class{allowHalfOpen=true;_destroy;constructor(e=new i$1,t=new l$1){Object.assign(this,e),Object.assign(this,t),this._destroy=m(e._destroy,t._destroy);}};function _(){return Object.assign(c.prototype,i$1.prototype),Object.assign(c.prototype,l$1.prototype),c}function m(...n){return function(...e){for(const t of n)t(...e);}}const g=_();class A extends g{__unenv__={};bufferSize=0;bytesRead=0;bytesWritten=0;connecting=false;destroyed=false;pending=false;localAddress="";localPort=0;remoteAddress="";remoteFamily="";remotePort=0;autoSelectFamilyAttemptedAddresses=[];readyState="readOnly";constructor(e){super();}write(e,t,r){return  false}connect(e,t,r){return this}end(e,t,r){return this}setEncoding(e){return this}pause(){return this}resume(){return this}setTimeout(e,t){return this}setNoDelay(e){return this}setKeepAlive(e,t){return this}address(){return {}}unref(){return this}ref(){return this}destroySoon(){this.destroy();}resetAndDestroy(){const e=new Error("ERR_SOCKET_CLOSED");return e.code="ERR_SOCKET_CLOSED",this.destroy(e),this}}class y extends i$1{aborted=false;httpVersion="1.1";httpVersionMajor=1;httpVersionMinor=1;complete=true;connection;socket;headers={};trailers={};method="GET";url="/";statusCode=200;statusMessage="";closed=false;errored=null;readable=false;constructor(e){super(),this.socket=this.connection=e||new A;}get rawHeaders(){const e=this.headers,t=[];for(const r in e)if(Array.isArray(e[r]))for(const s of e[r])t.push(r,s);else t.push(r,e[r]);return t}get rawTrailers(){return []}setTimeout(e,t){return this}get headersDistinct(){return p(this.headers)}get trailersDistinct(){return p(this.trailers)}}function p(n){const e={};for(const[t,r]of Object.entries(n))t&&(e[t]=(Array.isArray(r)?r:[r]).filter(Boolean));return e}class w extends l$1{statusCode=200;statusMessage="";upgrading=false;chunkedEncoding=false;shouldKeepAlive=false;useChunkedEncodingByDefault=false;sendDate=false;finished=false;headersSent=false;strictContentLength=false;connection=null;socket=null;req;_headers={};constructor(e){super(),this.req=e;}assignSocket(e){e._httpMessage=this,this.socket=e,this.connection=e,this.emit("socket",e),this._flush();}_flush(){this.flushHeaders();}detachSocket(e){}writeContinue(e){}writeHead(e,t,r){e&&(this.statusCode=e),typeof t=="string"&&(this.statusMessage=t,t=void 0);const s=r||t;if(s&&!Array.isArray(s))for(const a in s)this.setHeader(a,s[a]);return this.headersSent=true,this}writeProcessing(){}setTimeout(e,t){return this}appendHeader(e,t){e=e.toLowerCase();const r=this._headers[e],s=[...Array.isArray(r)?r:[r],...Array.isArray(t)?t:[t]].filter(Boolean);return this._headers[e]=s.length>1?s:s[0],this}setHeader(e,t){return this._headers[e.toLowerCase()]=t,this}setHeaders(e){for(const[t,r]of Object.entries(e))this.setHeader(t,r);return this}getHeader(e){return this._headers[e.toLowerCase()]}getHeaders(){return this._headers}getHeaderNames(){return Object.keys(this._headers)}hasHeader(e){return e.toLowerCase()in this._headers}removeHeader(e){delete this._headers[e.toLowerCase()];}addTrailers(e){}flushHeaders(){}writeEarlyHints(e,t){typeof t=="function"&&t();}}const E=(()=>{const n=function(){};return n.prototype=Object.create(null),n})();function R(n={}){const e=new E,t=Array.isArray(n)||H(n)?n:Object.entries(n);for(const[r,s]of t)if(s){if(e[r]===void 0){e[r]=s;continue}e[r]=[...Array.isArray(e[r])?e[r]:[e[r]],...Array.isArray(s)?s:[s]];}return e}function H(n){return typeof n?.entries=="function"}function v(n={}){if(n instanceof Headers)return n;const e=new Headers;for(const[t,r]of Object.entries(n))if(r!==void 0){if(Array.isArray(r)){for(const s of r)e.append(t,String(s));continue}e.set(t,String(r));}return e}const S=new Set([101,204,205,304]);async function b(n,e){const t=new y,r=new w(t);t.url=e.url?.toString()||"/";let s;if(!t.url.startsWith("/")){const d=new URL(t.url);s=d.host,t.url=d.pathname+d.search+d.hash;}t.method=e.method||"GET",t.headers=R(e.headers||{}),t.headers.host||(t.headers.host=e.host||s||"localhost"),t.connection.encrypted=t.connection.encrypted||e.protocol==="https",t.body=e.body||null,t.__unenv__=e.context,await n(t,r);let a=r._data;(S.has(r.statusCode)||t.method.toUpperCase()==="HEAD")&&(a=null,delete r._headers["content-length"]);const u={status:r.statusCode,statusText:r.statusMessage,headers:r._headers,body:a};return t.destroy(),r.destroy(),u}async function C(n,e,t={}){try{const r=await b(n,{url:e,...t});return new Response(r.body,{status:r.status,statusText:r.statusText,headers:v(r.headers)})}catch(r){return new Response(r.toString(),{status:Number.parseInt(r.statusCode||r.code)||500,statusText:r.statusText})}}

function hasProp(obj, prop) {
  try {
    return prop in obj;
  } catch {
    return false;
  }
}

class H3Error extends Error {
  static __h3_error__ = true;
  statusCode = 500;
  fatal = false;
  unhandled = false;
  statusMessage;
  data;
  cause;
  constructor(message, opts = {}) {
    super(message, opts);
    if (opts.cause && !this.cause) {
      this.cause = opts.cause;
    }
  }
  toJSON() {
    const obj = {
      message: this.message,
      statusCode: sanitizeStatusCode(this.statusCode, 500)
    };
    if (this.statusMessage) {
      obj.statusMessage = sanitizeStatusMessage(this.statusMessage);
    }
    if (this.data !== void 0) {
      obj.data = this.data;
    }
    return obj;
  }
}
function createError$1(input) {
  if (typeof input === "string") {
    return new H3Error(input);
  }
  if (isError(input)) {
    return input;
  }
  const err = new H3Error(input.message ?? input.statusMessage ?? "", {
    cause: input.cause || input
  });
  if (hasProp(input, "stack")) {
    try {
      Object.defineProperty(err, "stack", {
        get() {
          return input.stack;
        }
      });
    } catch {
      try {
        err.stack = input.stack;
      } catch {
      }
    }
  }
  if (input.data) {
    err.data = input.data;
  }
  if (input.statusCode) {
    err.statusCode = sanitizeStatusCode(input.statusCode, err.statusCode);
  } else if (input.status) {
    err.statusCode = sanitizeStatusCode(input.status, err.statusCode);
  }
  if (input.statusMessage) {
    err.statusMessage = input.statusMessage;
  } else if (input.statusText) {
    err.statusMessage = input.statusText;
  }
  if (err.statusMessage) {
    const originalMessage = err.statusMessage;
    const sanitizedMessage = sanitizeStatusMessage(err.statusMessage);
    if (sanitizedMessage !== originalMessage) {
      console.warn(
        "[h3] Please prefer using `message` for longer error messages instead of `statusMessage`. In the future, `statusMessage` will be sanitized by default."
      );
    }
  }
  if (input.fatal !== void 0) {
    err.fatal = input.fatal;
  }
  if (input.unhandled !== void 0) {
    err.unhandled = input.unhandled;
  }
  return err;
}
function sendError(event, error, debug) {
  if (event.handled) {
    return;
  }
  const h3Error = isError(error) ? error : createError$1(error);
  const responseBody = {
    statusCode: h3Error.statusCode,
    statusMessage: h3Error.statusMessage,
    stack: [],
    data: h3Error.data
  };
  if (debug) {
    responseBody.stack = (h3Error.stack || "").split("\n").map((l) => l.trim());
  }
  if (event.handled) {
    return;
  }
  const _code = Number.parseInt(h3Error.statusCode);
  setResponseStatus(event, _code, h3Error.statusMessage);
  event.node.res.setHeader("content-type", MIMES.json);
  event.node.res.end(JSON.stringify(responseBody, void 0, 2));
}
function isError(input) {
  return input?.constructor?.__h3_error__ === true;
}
function isMethod(event, expected, allowHead) {
  if (typeof expected === "string") {
    if (event.method === expected) {
      return true;
    }
  } else if (expected.includes(event.method)) {
    return true;
  }
  return false;
}
function assertMethod(event, expected, allowHead) {
  if (!isMethod(event, expected)) {
    throw createError$1({
      statusCode: 405,
      statusMessage: "HTTP method is not allowed."
    });
  }
}
function getRequestHeaders(event) {
  const _headers = {};
  for (const key in event.node.req.headers) {
    const val = event.node.req.headers[key];
    _headers[key] = Array.isArray(val) ? val.filter(Boolean).join(", ") : val;
  }
  return _headers;
}
function getRequestHeader(event, name) {
  const headers = getRequestHeaders(event);
  const value = headers[name.toLowerCase()];
  return value;
}
function getRequestHost(event, opts = {}) {
  if (opts.xForwardedHost) {
    const _header = event.node.req.headers["x-forwarded-host"];
    const xForwardedHost = (_header || "").split(",").shift()?.trim();
    if (xForwardedHost) {
      return xForwardedHost;
    }
  }
  return event.node.req.headers.host || "localhost";
}
function getRequestProtocol(event, opts = {}) {
  if (opts.xForwardedProto !== false && event.node.req.headers["x-forwarded-proto"] === "https") {
    return "https";
  }
  return event.node.req.connection?.encrypted ? "https" : "http";
}
function getRequestURL(event, opts = {}) {
  const host = getRequestHost(event, opts);
  const protocol = getRequestProtocol(event, opts);
  const path = (event.node.req.originalUrl || event.path).replace(
    /^[/\\]+/g,
    "/"
  );
  return new URL(path, `${protocol}://${host}`);
}

const RawBodySymbol = Symbol.for("h3RawBody");
const PayloadMethods$1 = ["PATCH", "POST", "PUT", "DELETE"];
function readRawBody(event, encoding = "utf8") {
  assertMethod(event, PayloadMethods$1);
  const _rawBody = event._requestBody || event.web?.request?.body || event.node.req[RawBodySymbol] || event.node.req.rawBody || event.node.req.body;
  if (_rawBody) {
    const promise2 = Promise.resolve(_rawBody).then((_resolved) => {
      if (Buffer.isBuffer(_resolved)) {
        return _resolved;
      }
      if (typeof _resolved.pipeTo === "function") {
        return new Promise((resolve, reject) => {
          const chunks = [];
          _resolved.pipeTo(
            new WritableStream({
              write(chunk) {
                chunks.push(chunk);
              },
              close() {
                resolve(Buffer.concat(chunks));
              },
              abort(reason) {
                reject(reason);
              }
            })
          ).catch(reject);
        });
      } else if (typeof _resolved.pipe === "function") {
        return new Promise((resolve, reject) => {
          const chunks = [];
          _resolved.on("data", (chunk) => {
            chunks.push(chunk);
          }).on("end", () => {
            resolve(Buffer.concat(chunks));
          }).on("error", reject);
        });
      }
      if (_resolved.constructor === Object) {
        return Buffer.from(JSON.stringify(_resolved));
      }
      if (_resolved instanceof URLSearchParams) {
        return Buffer.from(_resolved.toString());
      }
      if (_resolved instanceof FormData) {
        return new Response(_resolved).bytes().then((uint8arr) => Buffer.from(uint8arr));
      }
      return Buffer.from(_resolved);
    });
    return encoding ? promise2.then((buff) => buff.toString(encoding)) : promise2;
  }
  if (!Number.parseInt(event.node.req.headers["content-length"] || "") && !/\bchunked\b/i.test(
    String(event.node.req.headers["transfer-encoding"] ?? "")
  )) {
    return Promise.resolve(void 0);
  }
  const promise = event.node.req[RawBodySymbol] = new Promise(
    (resolve, reject) => {
      const bodyData = [];
      event.node.req.on("error", (err) => {
        reject(err);
      }).on("data", (chunk) => {
        bodyData.push(chunk);
      }).on("end", () => {
        resolve(Buffer.concat(bodyData));
      });
    }
  );
  const result = encoding ? promise.then((buff) => buff.toString(encoding)) : promise;
  return result;
}
function getRequestWebStream(event) {
  if (!PayloadMethods$1.includes(event.method)) {
    return;
  }
  const bodyStream = event.web?.request?.body || event._requestBody;
  if (bodyStream) {
    return bodyStream;
  }
  const _hasRawBody = RawBodySymbol in event.node.req || "rawBody" in event.node.req || "body" in event.node.req || "__unenv__" in event.node.req;
  if (_hasRawBody) {
    return new ReadableStream({
      async start(controller) {
        const _rawBody = await readRawBody(event, false);
        if (_rawBody) {
          controller.enqueue(_rawBody);
        }
        controller.close();
      }
    });
  }
  return new ReadableStream({
    start: (controller) => {
      event.node.req.on("data", (chunk) => {
        controller.enqueue(chunk);
      });
      event.node.req.on("end", () => {
        controller.close();
      });
      event.node.req.on("error", (err) => {
        controller.error(err);
      });
    }
  });
}

function handleCacheHeaders(event, opts) {
  const cacheControls = ["public", ...opts.cacheControls || []];
  let cacheMatched = false;
  if (opts.maxAge !== void 0) {
    cacheControls.push(`max-age=${+opts.maxAge}`, `s-maxage=${+opts.maxAge}`);
  }
  if (opts.modifiedTime) {
    const modifiedTime = new Date(opts.modifiedTime);
    const ifModifiedSince = event.node.req.headers["if-modified-since"];
    event.node.res.setHeader("last-modified", modifiedTime.toUTCString());
    if (ifModifiedSince && new Date(ifModifiedSince) >= modifiedTime) {
      cacheMatched = true;
    }
  }
  if (opts.etag) {
    event.node.res.setHeader("etag", opts.etag);
    const ifNonMatch = event.node.req.headers["if-none-match"];
    if (ifNonMatch === opts.etag) {
      cacheMatched = true;
    }
  }
  event.node.res.setHeader("cache-control", cacheControls.join(", "));
  if (cacheMatched) {
    event.node.res.statusCode = 304;
    if (!event.handled) {
      event.node.res.end();
    }
    return true;
  }
  return false;
}

const MIMES = {
  html: "text/html",
  json: "application/json"
};

const DISALLOWED_STATUS_CHARS = /[^\u0009\u0020-\u007E]/g;
function sanitizeStatusMessage(statusMessage = "") {
  return statusMessage.replace(DISALLOWED_STATUS_CHARS, "");
}
function sanitizeStatusCode(statusCode, defaultStatusCode = 200) {
  if (!statusCode) {
    return defaultStatusCode;
  }
  if (typeof statusCode === "string") {
    statusCode = Number.parseInt(statusCode, 10);
  }
  if (statusCode < 100 || statusCode > 999) {
    return defaultStatusCode;
  }
  return statusCode;
}

function getDistinctCookieKey(name, opts) {
  return [name, opts.domain || "", opts.path || "/"].join(";");
}

function parseCookies(event) {
  return parse$1(event.node.req.headers.cookie || "");
}
function getCookie(event, name) {
  return parseCookies(event)[name];
}
function setCookie(event, name, value, serializeOptions = {}) {
  if (!serializeOptions.path) {
    serializeOptions = { path: "/", ...serializeOptions };
  }
  const newCookie = serialize$3(name, value, serializeOptions);
  const currentCookies = splitCookiesString(
    event.node.res.getHeader("set-cookie")
  );
  if (currentCookies.length === 0) {
    event.node.res.setHeader("set-cookie", newCookie);
    return;
  }
  const newCookieKey = getDistinctCookieKey(name, serializeOptions);
  event.node.res.removeHeader("set-cookie");
  for (const cookie of currentCookies) {
    const parsed = parseSetCookie$1(cookie);
    const key = getDistinctCookieKey(parsed.name, parsed);
    if (key === newCookieKey) {
      continue;
    }
    event.node.res.appendHeader("set-cookie", cookie);
  }
  event.node.res.appendHeader("set-cookie", newCookie);
}
function deleteCookie(event, name, serializeOptions) {
  setCookie(event, name, "", {
    ...serializeOptions,
    maxAge: 0
  });
}
function splitCookiesString(cookiesString) {
  if (Array.isArray(cookiesString)) {
    return cookiesString.flatMap((c) => splitCookiesString(c));
  }
  if (typeof cookiesString !== "string") {
    return [];
  }
  const cookiesStrings = [];
  let pos = 0;
  let start;
  let ch;
  let lastComma;
  let nextStart;
  let cookiesSeparatorFound;
  const skipWhitespace = () => {
    while (pos < cookiesString.length && /\s/.test(cookiesString.charAt(pos))) {
      pos += 1;
    }
    return pos < cookiesString.length;
  };
  const notSpecialChar = () => {
    ch = cookiesString.charAt(pos);
    return ch !== "=" && ch !== ";" && ch !== ",";
  };
  while (pos < cookiesString.length) {
    start = pos;
    cookiesSeparatorFound = false;
    while (skipWhitespace()) {
      ch = cookiesString.charAt(pos);
      if (ch === ",") {
        lastComma = pos;
        pos += 1;
        skipWhitespace();
        nextStart = pos;
        while (pos < cookiesString.length && notSpecialChar()) {
          pos += 1;
        }
        if (pos < cookiesString.length && cookiesString.charAt(pos) === "=") {
          cookiesSeparatorFound = true;
          pos = nextStart;
          cookiesStrings.push(cookiesString.slice(start, lastComma));
          start = pos;
        } else {
          pos = lastComma + 1;
        }
      } else {
        pos += 1;
      }
    }
    if (!cookiesSeparatorFound || pos >= cookiesString.length) {
      cookiesStrings.push(cookiesString.slice(start));
    }
  }
  return cookiesStrings;
}

const defer = typeof setImmediate === "undefined" ? (fn) => fn() : setImmediate;
function send(event, data, type) {
  if (type) {
    defaultContentType(event, type);
  }
  return new Promise((resolve) => {
    defer(() => {
      if (!event.handled) {
        event.node.res.end(data);
      }
      resolve();
    });
  });
}
function sendNoContent(event, code) {
  if (event.handled) {
    return;
  }
  if (!code && event.node.res.statusCode !== 200) {
    code = event.node.res.statusCode;
  }
  const _code = sanitizeStatusCode(code, 204);
  if (_code === 204) {
    event.node.res.removeHeader("content-length");
  }
  event.node.res.writeHead(_code);
  event.node.res.end();
}
function setResponseStatus(event, code, text) {
  if (code) {
    event.node.res.statusCode = sanitizeStatusCode(
      code,
      event.node.res.statusCode
    );
  }
  if (text) {
    event.node.res.statusMessage = sanitizeStatusMessage(text);
  }
}
function getResponseStatus(event) {
  return event.node.res.statusCode;
}
function defaultContentType(event, type) {
  if (type && event.node.res.statusCode !== 304 && !event.node.res.getHeader("content-type")) {
    event.node.res.setHeader("content-type", type);
  }
}
function sendRedirect(event, location, code = 302) {
  event.node.res.statusCode = sanitizeStatusCode(
    code,
    event.node.res.statusCode
  );
  event.node.res.setHeader("location", location);
  const encodedLoc = location.replace(/"/g, "%22");
  const html = `<!DOCTYPE html><html><head><meta http-equiv="refresh" content="0; url=${encodedLoc}"></head></html>`;
  return send(event, html, MIMES.html);
}
function getResponseHeader(event, name) {
  return event.node.res.getHeader(name);
}
function setResponseHeaders(event, headers) {
  for (const [name, value] of Object.entries(headers)) {
    event.node.res.setHeader(
      name,
      value
    );
  }
}
const setHeaders = setResponseHeaders;
function setResponseHeader(event, name, value) {
  event.node.res.setHeader(name, value);
}
const setHeader = setResponseHeader;
function appendResponseHeader(event, name, value) {
  let current = event.node.res.getHeader(name);
  if (!current) {
    event.node.res.setHeader(name, value);
    return;
  }
  if (!Array.isArray(current)) {
    current = [current.toString()];
  }
  event.node.res.setHeader(name, [...current, value]);
}
function removeResponseHeader(event, name) {
  return event.node.res.removeHeader(name);
}
function isStream(data) {
  if (!data || typeof data !== "object") {
    return false;
  }
  if (typeof data.pipe === "function") {
    if (typeof data._read === "function") {
      return true;
    }
    if (typeof data.abort === "function") {
      return true;
    }
  }
  if (typeof data.pipeTo === "function") {
    return true;
  }
  return false;
}
function isWebResponse(data) {
  return typeof Response !== "undefined" && data instanceof Response;
}
function sendStream(event, stream) {
  if (!stream || typeof stream !== "object") {
    throw new Error("[h3] Invalid stream provided.");
  }
  event.node.res._data = stream;
  if (!event.node.res.socket) {
    event._handled = true;
    return Promise.resolve();
  }
  if (hasProp(stream, "pipeTo") && typeof stream.pipeTo === "function") {
    return stream.pipeTo(
      new WritableStream({
        write(chunk) {
          event.node.res.write(chunk);
        }
      })
    ).then(() => {
      event.node.res.end();
    });
  }
  if (hasProp(stream, "pipe") && typeof stream.pipe === "function") {
    return new Promise((resolve, reject) => {
      stream.pipe(event.node.res);
      if (stream.on) {
        stream.on("end", () => {
          event.node.res.end();
          resolve();
        });
        stream.on("error", (error) => {
          reject(error);
        });
      }
      event.node.res.on("close", () => {
        if (stream.abort) {
          stream.abort();
        }
      });
    });
  }
  throw new Error("[h3] Invalid or incompatible stream provided.");
}
const noop = () => {
};
function writeEarlyHints(event, hints, cb = noop) {
  if (!event.node.res.socket) {
    cb();
    return;
  }
  if (typeof hints === "string" || Array.isArray(hints)) {
    hints = { link: hints };
  }
  if (hints.link) {
    hints.link = Array.isArray(hints.link) ? hints.link : hints.link.split(",");
  }
  const headers = Object.entries(hints).map(
    (e) => [e[0].toLowerCase(), e[1]]
  );
  if (headers.length === 0) {
    cb();
    return;
  }
  let hint = "HTTP/1.1 103 Early Hints";
  if (hints.link) {
    hint += `\r
Link: ${hints.link.join(", ")}`;
  }
  for (const [header, value] of headers) {
    if (header === "link") {
      continue;
    }
    hint += `\r
${header}: ${value}`;
  }
  if (event.node.res.socket) {
    event.node.res.socket.write(
      `${hint}\r
\r
`,
      "utf8",
      cb
    );
  } else {
    cb();
  }
}
function sendWebResponse(event, response) {
  for (const [key, value] of response.headers) {
    if (key === "set-cookie") {
      event.node.res.appendHeader(key, splitCookiesString(value));
    } else {
      event.node.res.setHeader(key, value);
    }
  }
  if (response.status) {
    event.node.res.statusCode = sanitizeStatusCode(
      response.status,
      event.node.res.statusCode
    );
  }
  if (response.statusText) {
    event.node.res.statusMessage = sanitizeStatusMessage(response.statusText);
  }
  if (response.redirected) {
    event.node.res.setHeader("location", response.url);
  }
  if (!response.body) {
    event.node.res.end();
    return;
  }
  return sendStream(event, response.body);
}

const PayloadMethods = /* @__PURE__ */ new Set(["PATCH", "POST", "PUT", "DELETE"]);
const ignoredHeaders = /* @__PURE__ */ new Set([
  "transfer-encoding",
  "accept-encoding",
  "connection",
  "keep-alive",
  "upgrade",
  "expect",
  "host",
  "accept"
]);
async function proxyRequest(event, target, opts = {}) {
  let body;
  let duplex;
  if (PayloadMethods.has(event.method)) {
    if (opts.streamRequest) {
      body = getRequestWebStream(event);
      duplex = "half";
    } else {
      body = await readRawBody(event, false).catch(() => void 0);
    }
  }
  const method = opts.fetchOptions?.method || event.method;
  const fetchHeaders = mergeHeaders$1(
    getProxyRequestHeaders(event, { host: target.startsWith("/") }),
    opts.fetchOptions?.headers,
    opts.headers
  );
  return sendProxy(event, target, {
    ...opts,
    fetchOptions: {
      method,
      body,
      duplex,
      ...opts.fetchOptions,
      headers: fetchHeaders
    }
  });
}
async function sendProxy(event, target, opts = {}) {
  let response;
  try {
    response = await _getFetch(opts.fetch)(target, {
      headers: opts.headers,
      ignoreResponseError: true,
      // make $ofetch.raw transparent
      ...opts.fetchOptions
    });
  } catch (error) {
    throw createError$1({
      status: 502,
      statusMessage: "Bad Gateway",
      cause: error
    });
  }
  event.node.res.statusCode = sanitizeStatusCode(
    response.status,
    event.node.res.statusCode
  );
  event.node.res.statusMessage = sanitizeStatusMessage(response.statusText);
  const cookies = [];
  for (const [key, value] of response.headers.entries()) {
    if (key === "content-encoding") {
      continue;
    }
    if (key === "content-length") {
      continue;
    }
    if (key === "set-cookie") {
      cookies.push(...splitCookiesString(value));
      continue;
    }
    event.node.res.setHeader(key, value);
  }
  if (cookies.length > 0) {
    event.node.res.setHeader(
      "set-cookie",
      cookies.map((cookie) => {
        if (opts.cookieDomainRewrite) {
          cookie = rewriteCookieProperty(
            cookie,
            opts.cookieDomainRewrite,
            "domain"
          );
        }
        if (opts.cookiePathRewrite) {
          cookie = rewriteCookieProperty(
            cookie,
            opts.cookiePathRewrite,
            "path"
          );
        }
        return cookie;
      })
    );
  }
  if (opts.onResponse) {
    await opts.onResponse(event, response);
  }
  if (response._data !== void 0) {
    return response._data;
  }
  if (event.handled) {
    return;
  }
  if (opts.sendStream === false) {
    const data = new Uint8Array(await response.arrayBuffer());
    return event.node.res.end(data);
  }
  if (response.body) {
    for await (const chunk of response.body) {
      event.node.res.write(chunk);
    }
  }
  return event.node.res.end();
}
function getProxyRequestHeaders(event, opts) {
  const headers = /* @__PURE__ */ Object.create(null);
  const reqHeaders = getRequestHeaders(event);
  for (const name in reqHeaders) {
    if (!ignoredHeaders.has(name) || name === "host" && opts?.host) {
      headers[name] = reqHeaders[name];
    }
  }
  return headers;
}
function fetchWithEvent(event, req, init, options) {
  return _getFetch(options?.fetch)(req, {
    ...init,
    context: init?.context || event.context,
    headers: {
      ...getProxyRequestHeaders(event, {
        host: typeof req === "string" && req.startsWith("/")
      }),
      ...init?.headers
    }
  });
}
function _getFetch(_fetch) {
  if (_fetch) {
    return _fetch;
  }
  if (globalThis.fetch) {
    return globalThis.fetch;
  }
  throw new Error(
    "fetch is not available. Try importing `node-fetch-native/polyfill` for Node.js."
  );
}
function rewriteCookieProperty(header, map, property) {
  const _map = typeof map === "string" ? { "*": map } : map;
  return header.replace(
    new RegExp(`(;\\s*${property}=)([^;]+)`, "gi"),
    (match, prefix, previousValue) => {
      let newValue;
      if (previousValue in _map) {
        newValue = _map[previousValue];
      } else if ("*" in _map) {
        newValue = _map["*"];
      } else {
        return match;
      }
      return newValue ? prefix + newValue : "";
    }
  );
}
function mergeHeaders$1(defaults, ...inputs) {
  const _inputs = inputs.filter(Boolean);
  if (_inputs.length === 0) {
    return defaults;
  }
  const merged = new Headers(defaults);
  for (const input of _inputs) {
    const entries = Array.isArray(input) ? input : typeof input.entries === "function" ? input.entries() : Object.entries(input);
    for (const [key, value] of entries) {
      if (value !== void 0) {
        merged.set(key, value);
      }
    }
  }
  return merged;
}

class H3Event {
  "__is_event__" = true;
  // Context
  node;
  // Node
  web;
  // Web
  context = {};
  // Shared
  // Request
  _method;
  _path;
  _headers;
  _requestBody;
  // Response
  _handled = false;
  // Hooks
  _onBeforeResponseCalled;
  _onAfterResponseCalled;
  constructor(req, res) {
    this.node = { req, res };
  }
  // --- Request ---
  get method() {
    if (!this._method) {
      this._method = (this.node.req.method || "GET").toUpperCase();
    }
    return this._method;
  }
  get path() {
    return this._path || this.node.req.url || "/";
  }
  get headers() {
    if (!this._headers) {
      this._headers = _normalizeNodeHeaders(this.node.req.headers);
    }
    return this._headers;
  }
  // --- Respoonse ---
  get handled() {
    return this._handled || this.node.res.writableEnded || this.node.res.headersSent;
  }
  respondWith(response) {
    return Promise.resolve(response).then(
      (_response) => sendWebResponse(this, _response)
    );
  }
  // --- Utils ---
  toString() {
    return `[${this.method}] ${this.path}`;
  }
  toJSON() {
    return this.toString();
  }
  // --- Deprecated ---
  /** @deprecated Please use `event.node.req` instead. */
  get req() {
    return this.node.req;
  }
  /** @deprecated Please use `event.node.res` instead. */
  get res() {
    return this.node.res;
  }
}
function isEvent(input) {
  return hasProp(input, "__is_event__");
}
function createEvent(req, res) {
  return new H3Event(req, res);
}
function _normalizeNodeHeaders(nodeHeaders) {
  const headers = new Headers();
  for (const [name, value] of Object.entries(nodeHeaders)) {
    if (Array.isArray(value)) {
      for (const item of value) {
        headers.append(name, item);
      }
    } else if (value) {
      headers.set(name, value);
    }
  }
  return headers;
}

function defineEventHandler(handler) {
  if (typeof handler === "function") {
    handler.__is_handler__ = true;
    return handler;
  }
  const _hooks = {
    onRequest: _normalizeArray(handler.onRequest),
    onBeforeResponse: _normalizeArray(handler.onBeforeResponse)
  };
  const _handler = (event) => {
    return _callHandler(event, handler.handler, _hooks);
  };
  _handler.__is_handler__ = true;
  _handler.__resolve__ = handler.handler.__resolve__;
  _handler.__websocket__ = handler.websocket;
  return _handler;
}
function _normalizeArray(input) {
  return input ? Array.isArray(input) ? input : [input] : void 0;
}
async function _callHandler(event, handler, hooks) {
  if (hooks.onRequest) {
    for (const hook of hooks.onRequest) {
      await hook(event);
      if (event.handled) {
        return;
      }
    }
  }
  const body = await handler(event);
  const response = { body };
  if (hooks.onBeforeResponse) {
    for (const hook of hooks.onBeforeResponse) {
      await hook(event, response);
    }
  }
  return response.body;
}
const eventHandler = defineEventHandler;
function isEventHandler(input) {
  return hasProp(input, "__is_handler__");
}
function toEventHandler(input, _, _route) {
  return input;
}
function defineLazyEventHandler(factory) {
  let _promise;
  let _resolved;
  const resolveHandler = () => {
    if (_resolved) {
      return Promise.resolve(_resolved);
    }
    if (!_promise) {
      _promise = Promise.resolve(factory()).then((r) => {
        const handler2 = r.default || r;
        if (typeof handler2 !== "function") {
          throw new TypeError(
            "Invalid lazy handler result. It should be a function:",
            handler2
          );
        }
        _resolved = { handler: toEventHandler(r.default || r) };
        return _resolved;
      });
    }
    return _promise;
  };
  const handler = eventHandler((event) => {
    if (_resolved) {
      return _resolved.handler(event);
    }
    return resolveHandler().then((r) => r.handler(event));
  });
  handler.__resolve__ = resolveHandler;
  return handler;
}
const lazyEventHandler = defineLazyEventHandler;

function createApp(options = {}) {
  const stack = [];
  const handler = createAppEventHandler(stack, options);
  const resolve = createResolver(stack);
  handler.__resolve__ = resolve;
  const getWebsocket = cachedFn(() => websocketOptions(resolve, options));
  const app = {
    // @ts-expect-error
    use: (arg1, arg2, arg3) => use(app, arg1, arg2, arg3),
    resolve,
    handler,
    stack,
    options,
    get websocket() {
      return getWebsocket();
    }
  };
  return app;
}
function use(app, arg1, arg2, arg3) {
  if (Array.isArray(arg1)) {
    for (const i of arg1) {
      use(app, i, arg2, arg3);
    }
  } else if (Array.isArray(arg2)) {
    for (const i of arg2) {
      use(app, arg1, i, arg3);
    }
  } else if (typeof arg1 === "string") {
    app.stack.push(
      normalizeLayer({ ...arg3, route: arg1, handler: arg2 })
    );
  } else if (typeof arg1 === "function") {
    app.stack.push(normalizeLayer({ ...arg2, handler: arg1 }));
  } else {
    app.stack.push(normalizeLayer({ ...arg1 }));
  }
  return app;
}
function createAppEventHandler(stack, options) {
  const spacing = options.debug ? 2 : void 0;
  return eventHandler(async (event) => {
    event.node.req.originalUrl = event.node.req.originalUrl || event.node.req.url || "/";
    const _rawReqUrl = event.node.req.url || "/";
    const _reqPath = _decodePath(event._path || _rawReqUrl);
    event._path = _reqPath;
    const _needsRawUrl = _reqPath !== _rawReqUrl;
    let _layerPath;
    if (options.onRequest) {
      await options.onRequest(event);
    }
    for (const layer of stack) {
      if (layer.route.length > 1) {
        if (!_reqPath.startsWith(layer.route)) {
          continue;
        }
        _layerPath = _reqPath.slice(layer.route.length) || "/";
      } else {
        _layerPath = _reqPath;
      }
      if (layer.match && !layer.match(_layerPath, event)) {
        continue;
      }
      event._path = _layerPath;
      event.node.req.url = _needsRawUrl ? layer.route.length > 1 ? _rawReqUrl.slice(layer.route.length) || "/" : _rawReqUrl : _layerPath;
      const val = await layer.handler(event);
      const _body = val === void 0 ? void 0 : await val;
      if (_body !== void 0) {
        const _response = { body: _body };
        if (options.onBeforeResponse) {
          event._onBeforeResponseCalled = true;
          await options.onBeforeResponse(event, _response);
        }
        await handleHandlerResponse(event, _response.body, spacing);
        if (options.onAfterResponse) {
          event._onAfterResponseCalled = true;
          await options.onAfterResponse(event, _response);
        }
        return;
      }
      if (event.handled) {
        if (options.onAfterResponse) {
          event._onAfterResponseCalled = true;
          await options.onAfterResponse(event, void 0);
        }
        return;
      }
    }
    if (!event.handled) {
      throw createError$1({
        statusCode: 404,
        statusMessage: `Cannot find any path matching ${event.path || "/"}.`
      });
    }
    if (options.onAfterResponse) {
      event._onAfterResponseCalled = true;
      await options.onAfterResponse(event, void 0);
    }
  });
}
function createResolver(stack) {
  return async (path) => {
    let _layerPath;
    for (const layer of stack) {
      if (layer.route === "/" && !layer.handler.__resolve__) {
        continue;
      }
      if (!path.startsWith(layer.route)) {
        continue;
      }
      _layerPath = path.slice(layer.route.length) || "/";
      if (layer.match && !layer.match(_layerPath, void 0)) {
        continue;
      }
      let res = { route: layer.route, handler: layer.handler };
      if (res.handler.__resolve__) {
        const _res = await res.handler.__resolve__(_layerPath);
        if (!_res) {
          continue;
        }
        res = {
          ...res,
          ..._res,
          route: joinURL(res.route || "/", _res.route || "/")
        };
      }
      return res;
    }
  };
}
function normalizeLayer(input) {
  let handler = input.handler;
  if (handler.handler) {
    handler = handler.handler;
  }
  if (input.lazy) {
    handler = lazyEventHandler(handler);
  } else if (!isEventHandler(handler)) {
    handler = toEventHandler(handler, void 0, input.route);
  }
  return {
    route: withoutTrailingSlash(input.route),
    match: input.match,
    handler
  };
}
function handleHandlerResponse(event, val, jsonSpace) {
  if (val === null) {
    return sendNoContent(event);
  }
  if (val) {
    if (isWebResponse(val)) {
      return sendWebResponse(event, val);
    }
    if (isStream(val)) {
      return sendStream(event, val);
    }
    if (val.buffer) {
      return send(event, val);
    }
    if (val.arrayBuffer && typeof val.arrayBuffer === "function") {
      return val.arrayBuffer().then((arrayBuffer) => {
        return send(event, Buffer.from(arrayBuffer), val.type);
      });
    }
    if (val instanceof Error) {
      throw createError$1(val);
    }
    if (typeof val.end === "function") {
      return true;
    }
  }
  const valType = typeof val;
  if (valType === "string") {
    return send(event, val, MIMES.html);
  }
  if (valType === "object" || valType === "boolean" || valType === "number") {
    return send(event, JSON.stringify(val, void 0, jsonSpace), MIMES.json);
  }
  if (valType === "bigint") {
    return send(event, val.toString(), MIMES.json);
  }
  throw createError$1({
    statusCode: 500,
    statusMessage: `[h3] Cannot send ${valType} as response.`
  });
}
function cachedFn(fn) {
  let cache;
  return () => {
    if (!cache) {
      cache = fn();
    }
    return cache;
  };
}
function _decodePath(url) {
  const qIndex = url.indexOf("?");
  const path = qIndex === -1 ? url : url.slice(0, qIndex);
  const query = qIndex === -1 ? "" : url.slice(qIndex);
  const decodedPath = path.includes("%25") ? decodePath(path.replace(/%25/g, "%2525")) : decodePath(path);
  return decodedPath + query;
}
function websocketOptions(evResolver, appOptions) {
  return {
    ...appOptions.websocket,
    async resolve(info) {
      const url = info.request?.url || info.url || "/";
      const { pathname } = typeof url === "string" ? parseURL(url) : url;
      const resolved = await evResolver(pathname);
      return resolved?.handler?.__websocket__ || {};
    }
  };
}

const RouterMethods = [
  "connect",
  "delete",
  "get",
  "head",
  "options",
  "post",
  "put",
  "trace",
  "patch"
];
function createRouter(opts = {}) {
  const _router = createRouter$1({});
  const routes = {};
  let _matcher;
  const router = {};
  const addRoute = (path, handler, method) => {
    let route = routes[path];
    if (!route) {
      routes[path] = route = { path, handlers: {} };
      _router.insert(path, route);
    }
    if (Array.isArray(method)) {
      for (const m of method) {
        addRoute(path, handler, m);
      }
    } else {
      route.handlers[method] = toEventHandler(handler);
    }
    return router;
  };
  router.use = router.add = (path, handler, method) => addRoute(path, handler, method || "all");
  for (const method of RouterMethods) {
    router[method] = (path, handle) => router.add(path, handle, method);
  }
  const matchHandler = (path = "/", method = "get") => {
    const qIndex = path.indexOf("?");
    if (qIndex !== -1) {
      path = path.slice(0, Math.max(0, qIndex));
    }
    const matched = _router.lookup(path);
    if (!matched || !matched.handlers) {
      return {
        error: createError$1({
          statusCode: 404,
          name: "Not Found",
          statusMessage: `Cannot find any route matching ${path || "/"}.`
        })
      };
    }
    let handler = matched.handlers[method] || matched.handlers.all;
    if (!handler) {
      if (!_matcher) {
        _matcher = toRouteMatcher(_router);
      }
      const _matches = _matcher.matchAll(path).reverse();
      for (const _match of _matches) {
        if (_match.handlers[method]) {
          handler = _match.handlers[method];
          matched.handlers[method] = matched.handlers[method] || handler;
          break;
        }
        if (_match.handlers.all) {
          handler = _match.handlers.all;
          matched.handlers.all = matched.handlers.all || handler;
          break;
        }
      }
    }
    if (!handler) {
      return {
        error: createError$1({
          statusCode: 405,
          name: "Method Not Allowed",
          statusMessage: `Method ${method} is not allowed on this route.`
        })
      };
    }
    return { matched, handler };
  };
  const isPreemptive = opts.preemptive || opts.preemtive;
  router.handler = eventHandler((event) => {
    const match = matchHandler(
      event.path,
      event.method.toLowerCase()
    );
    if ("error" in match) {
      if (isPreemptive) {
        throw match.error;
      } else {
        return;
      }
    }
    event.context.matchedRoute = match.matched;
    const params = match.matched.params || {};
    event.context.params = params;
    return Promise.resolve(match.handler(event)).then((res) => {
      if (res === void 0 && isPreemptive) {
        return null;
      }
      return res;
    });
  });
  router.handler.__resolve__ = async (path) => {
    path = withLeadingSlash(path);
    const match = matchHandler(path);
    if ("error" in match) {
      return;
    }
    let res = {
      route: match.matched.path,
      handler: match.handler
    };
    if (match.handler.__resolve__) {
      const _res = await match.handler.__resolve__(path);
      if (!_res) {
        return;
      }
      res = { ...res, ..._res };
    }
    return res;
  };
  return router;
}
function toNodeListener(app) {
  const toNodeHandle = async function(req, res) {
    const event = createEvent(req, res);
    try {
      await app.handler(event);
    } catch (_error) {
      const error = createError$1(_error);
      if (!isError(_error)) {
        error.unhandled = true;
      }
      setResponseStatus(event, error.statusCode, error.statusMessage);
      if (app.options.onError) {
        await app.options.onError(error, event);
      }
      if (event.handled) {
        return;
      }
      if (error.unhandled || error.fatal) {
        console.error("[h3]", error.fatal ? "[fatal]" : "[unhandled]", error);
      }
      if (app.options.onBeforeResponse && !event._onBeforeResponseCalled) {
        await app.options.onBeforeResponse(event, { body: error });
      }
      await sendError(event, error, !!app.options.debug);
      if (app.options.onAfterResponse && !event._onAfterResponseCalled) {
        await app.options.onAfterResponse(event, { body: error });
      }
    }
  };
  return toNodeHandle;
}

function flatHooks(configHooks, hooks = {}, parentName) {
  for (const key in configHooks) {
    const subHook = configHooks[key];
    const name = parentName ? `${parentName}:${key}` : key;
    if (typeof subHook === "object" && subHook !== null) {
      flatHooks(subHook, hooks, name);
    } else if (typeof subHook === "function") {
      hooks[name] = subHook;
    }
  }
  return hooks;
}
const defaultTask = { run: (function_) => function_() };
const _createTask = () => defaultTask;
const createTask = typeof console.createTask !== "undefined" ? console.createTask : _createTask;
function serialTaskCaller(hooks, args) {
  const name = args.shift();
  const task = createTask(name);
  return hooks.reduce(
    (promise, hookFunction) => promise.then(() => task.run(() => hookFunction(...args))),
    Promise.resolve()
  );
}
function parallelTaskCaller(hooks, args) {
  const name = args.shift();
  const task = createTask(name);
  return Promise.all(hooks.map((hook) => task.run(() => hook(...args))));
}
function callEachWith(callbacks, arg0) {
  for (const callback of [...callbacks]) {
    callback(arg0);
  }
}

class Hookable {
  constructor() {
    this._hooks = {};
    this._before = void 0;
    this._after = void 0;
    this._deprecatedMessages = void 0;
    this._deprecatedHooks = {};
    this.hook = this.hook.bind(this);
    this.callHook = this.callHook.bind(this);
    this.callHookWith = this.callHookWith.bind(this);
  }
  hook(name, function_, options = {}) {
    if (!name || typeof function_ !== "function") {
      return () => {
      };
    }
    const originalName = name;
    let dep;
    while (this._deprecatedHooks[name]) {
      dep = this._deprecatedHooks[name];
      name = dep.to;
    }
    if (dep && !options.allowDeprecated) {
      let message = dep.message;
      if (!message) {
        message = `${originalName} hook has been deprecated` + (dep.to ? `, please use ${dep.to}` : "");
      }
      if (!this._deprecatedMessages) {
        this._deprecatedMessages = /* @__PURE__ */ new Set();
      }
      if (!this._deprecatedMessages.has(message)) {
        console.warn(message);
        this._deprecatedMessages.add(message);
      }
    }
    if (!function_.name) {
      try {
        Object.defineProperty(function_, "name", {
          get: () => "_" + name.replace(/\W+/g, "_") + "_hook_cb",
          configurable: true
        });
      } catch {
      }
    }
    this._hooks[name] = this._hooks[name] || [];
    this._hooks[name].push(function_);
    return () => {
      if (function_) {
        this.removeHook(name, function_);
        function_ = void 0;
      }
    };
  }
  hookOnce(name, function_) {
    let _unreg;
    let _function = (...arguments_) => {
      if (typeof _unreg === "function") {
        _unreg();
      }
      _unreg = void 0;
      _function = void 0;
      return function_(...arguments_);
    };
    _unreg = this.hook(name, _function);
    return _unreg;
  }
  removeHook(name, function_) {
    if (this._hooks[name]) {
      const index = this._hooks[name].indexOf(function_);
      if (index !== -1) {
        this._hooks[name].splice(index, 1);
      }
      if (this._hooks[name].length === 0) {
        delete this._hooks[name];
      }
    }
  }
  deprecateHook(name, deprecated) {
    this._deprecatedHooks[name] = typeof deprecated === "string" ? { to: deprecated } : deprecated;
    const _hooks = this._hooks[name] || [];
    delete this._hooks[name];
    for (const hook of _hooks) {
      this.hook(name, hook);
    }
  }
  deprecateHooks(deprecatedHooks) {
    Object.assign(this._deprecatedHooks, deprecatedHooks);
    for (const name in deprecatedHooks) {
      this.deprecateHook(name, deprecatedHooks[name]);
    }
  }
  addHooks(configHooks) {
    const hooks = flatHooks(configHooks);
    const removeFns = Object.keys(hooks).map(
      (key) => this.hook(key, hooks[key])
    );
    return () => {
      for (const unreg of removeFns.splice(0, removeFns.length)) {
        unreg();
      }
    };
  }
  removeHooks(configHooks) {
    const hooks = flatHooks(configHooks);
    for (const key in hooks) {
      this.removeHook(key, hooks[key]);
    }
  }
  removeAllHooks() {
    for (const key in this._hooks) {
      delete this._hooks[key];
    }
  }
  callHook(name, ...arguments_) {
    arguments_.unshift(name);
    return this.callHookWith(serialTaskCaller, name, ...arguments_);
  }
  callHookParallel(name, ...arguments_) {
    arguments_.unshift(name);
    return this.callHookWith(parallelTaskCaller, name, ...arguments_);
  }
  callHookWith(caller, name, ...arguments_) {
    const event = this._before || this._after ? { name, args: arguments_, context: {} } : void 0;
    if (this._before) {
      callEachWith(this._before, event);
    }
    const result = caller(
      name in this._hooks ? [...this._hooks[name]] : [],
      arguments_
    );
    if (result instanceof Promise) {
      return result.finally(() => {
        if (this._after && event) {
          callEachWith(this._after, event);
        }
      });
    }
    if (this._after && event) {
      callEachWith(this._after, event);
    }
    return result;
  }
  beforeEach(function_) {
    this._before = this._before || [];
    this._before.push(function_);
    return () => {
      if (this._before !== void 0) {
        const index = this._before.indexOf(function_);
        if (index !== -1) {
          this._before.splice(index, 1);
        }
      }
    };
  }
  afterEach(function_) {
    this._after = this._after || [];
    this._after.push(function_);
    return () => {
      if (this._after !== void 0) {
        const index = this._after.indexOf(function_);
        if (index !== -1) {
          this._after.splice(index, 1);
        }
      }
    };
  }
}
function createHooks() {
  return new Hookable();
}

const s=globalThis.Headers,i=globalThis.AbortController,l=globalThis.fetch||(()=>{throw new Error("[node-fetch-native] Failed to fetch: `globalThis.fetch` is not available!")});

class FetchError extends Error {
  constructor(message, opts) {
    super(message, opts);
    this.name = "FetchError";
    if (opts?.cause && !this.cause) {
      this.cause = opts.cause;
    }
  }
}
function createFetchError(ctx) {
  const errorMessage = ctx.error?.message || ctx.error?.toString() || "";
  const method = ctx.request?.method || ctx.options?.method || "GET";
  const url = ctx.request?.url || String(ctx.request) || "/";
  const requestStr = `[${method}] ${JSON.stringify(url)}`;
  const statusStr = ctx.response ? `${ctx.response.status} ${ctx.response.statusText}` : "<no response>";
  const message = `${requestStr}: ${statusStr}${errorMessage ? ` ${errorMessage}` : ""}`;
  const fetchError = new FetchError(
    message,
    ctx.error ? { cause: ctx.error } : void 0
  );
  for (const key of ["request", "options", "response"]) {
    Object.defineProperty(fetchError, key, {
      get() {
        return ctx[key];
      }
    });
  }
  for (const [key, refKey] of [
    ["data", "_data"],
    ["status", "status"],
    ["statusCode", "status"],
    ["statusText", "statusText"],
    ["statusMessage", "statusText"]
  ]) {
    Object.defineProperty(fetchError, key, {
      get() {
        return ctx.response && ctx.response[refKey];
      }
    });
  }
  return fetchError;
}

const payloadMethods = new Set(
  Object.freeze(["PATCH", "POST", "PUT", "DELETE"])
);
function isPayloadMethod(method = "GET") {
  return payloadMethods.has(method.toUpperCase());
}
function isJSONSerializable(value) {
  if (value === void 0) {
    return false;
  }
  const t = typeof value;
  if (t === "string" || t === "number" || t === "boolean" || t === null) {
    return true;
  }
  if (t !== "object") {
    return false;
  }
  if (Array.isArray(value)) {
    return true;
  }
  if (value.buffer) {
    return false;
  }
  if (value instanceof FormData || value instanceof URLSearchParams) {
    return false;
  }
  return value.constructor && value.constructor.name === "Object" || typeof value.toJSON === "function";
}
const textTypes = /* @__PURE__ */ new Set([
  "image/svg",
  "application/xml",
  "application/xhtml",
  "application/html"
]);
const JSON_RE = /^application\/(?:[\w!#$%&*.^`~-]*\+)?json(;.+)?$/i;
function detectResponseType(_contentType = "") {
  if (!_contentType) {
    return "json";
  }
  const contentType = _contentType.split(";").shift() || "";
  if (JSON_RE.test(contentType)) {
    return "json";
  }
  if (contentType === "text/event-stream") {
    return "stream";
  }
  if (textTypes.has(contentType) || contentType.startsWith("text/")) {
    return "text";
  }
  return "blob";
}
function resolveFetchOptions(request, input, defaults, Headers) {
  const headers = mergeHeaders(
    input?.headers ?? request?.headers,
    defaults?.headers,
    Headers
  );
  let query;
  if (defaults?.query || defaults?.params || input?.params || input?.query) {
    query = {
      ...defaults?.params,
      ...defaults?.query,
      ...input?.params,
      ...input?.query
    };
  }
  return {
    ...defaults,
    ...input,
    query,
    params: query,
    headers
  };
}
function mergeHeaders(input, defaults, Headers) {
  if (!defaults) {
    return new Headers(input);
  }
  const headers = new Headers(defaults);
  if (input) {
    for (const [key, value] of Symbol.iterator in input || Array.isArray(input) ? input : new Headers(input)) {
      headers.set(key, value);
    }
  }
  return headers;
}
async function callHooks(context, hooks) {
  if (hooks) {
    if (Array.isArray(hooks)) {
      for (const hook of hooks) {
        await hook(context);
      }
    } else {
      await hooks(context);
    }
  }
}

const retryStatusCodes = /* @__PURE__ */ new Set([
  408,
  // Request Timeout
  409,
  // Conflict
  425,
  // Too Early (Experimental)
  429,
  // Too Many Requests
  500,
  // Internal Server Error
  502,
  // Bad Gateway
  503,
  // Service Unavailable
  504
  // Gateway Timeout
]);
const nullBodyResponses = /* @__PURE__ */ new Set([101, 204, 205, 304]);
function createFetch(globalOptions = {}) {
  const {
    fetch = globalThis.fetch,
    Headers = globalThis.Headers,
    AbortController = globalThis.AbortController
  } = globalOptions;
  async function onError(context) {
    const isAbort = context.error && context.error.name === "AbortError" && !context.options.timeout || false;
    if (context.options.retry !== false && !isAbort) {
      let retries;
      if (typeof context.options.retry === "number") {
        retries = context.options.retry;
      } else {
        retries = isPayloadMethod(context.options.method) ? 0 : 1;
      }
      const responseCode = context.response && context.response.status || 500;
      if (retries > 0 && (Array.isArray(context.options.retryStatusCodes) ? context.options.retryStatusCodes.includes(responseCode) : retryStatusCodes.has(responseCode))) {
        const retryDelay = typeof context.options.retryDelay === "function" ? context.options.retryDelay(context) : context.options.retryDelay || 0;
        if (retryDelay > 0) {
          await new Promise((resolve) => setTimeout(resolve, retryDelay));
        }
        return $fetchRaw(context.request, {
          ...context.options,
          retry: retries - 1
        });
      }
    }
    const error = createFetchError(context);
    if (Error.captureStackTrace) {
      Error.captureStackTrace(error, $fetchRaw);
    }
    throw error;
  }
  const $fetchRaw = async function $fetchRaw2(_request, _options = {}) {
    const context = {
      request: _request,
      options: resolveFetchOptions(
        _request,
        _options,
        globalOptions.defaults,
        Headers
      ),
      response: void 0,
      error: void 0
    };
    if (context.options.method) {
      context.options.method = context.options.method.toUpperCase();
    }
    if (context.options.onRequest) {
      await callHooks(context, context.options.onRequest);
      if (!(context.options.headers instanceof Headers)) {
        context.options.headers = new Headers(
          context.options.headers || {}
          /* compat */
        );
      }
    }
    if (typeof context.request === "string") {
      if (context.options.baseURL) {
        context.request = withBase(context.request, context.options.baseURL);
      }
      if (context.options.query) {
        context.request = withQuery(context.request, context.options.query);
        delete context.options.query;
      }
      if ("query" in context.options) {
        delete context.options.query;
      }
      if ("params" in context.options) {
        delete context.options.params;
      }
    }
    if (context.options.body && isPayloadMethod(context.options.method)) {
      if (isJSONSerializable(context.options.body)) {
        const contentType = context.options.headers.get("content-type");
        if (typeof context.options.body !== "string") {
          context.options.body = contentType === "application/x-www-form-urlencoded" ? new URLSearchParams(
            context.options.body
          ).toString() : JSON.stringify(context.options.body);
        }
        if (!contentType) {
          context.options.headers.set("content-type", "application/json");
        }
        if (!context.options.headers.has("accept")) {
          context.options.headers.set("accept", "application/json");
        }
      } else if (
        // ReadableStream Body
        "pipeTo" in context.options.body && typeof context.options.body.pipeTo === "function" || // Node.js Stream Body
        typeof context.options.body.pipe === "function"
      ) {
        if (!("duplex" in context.options)) {
          context.options.duplex = "half";
        }
      }
    }
    let abortTimeout;
    if (!context.options.signal && context.options.timeout) {
      const controller = new AbortController();
      abortTimeout = setTimeout(() => {
        const error = new Error(
          "[TimeoutError]: The operation was aborted due to timeout"
        );
        error.name = "TimeoutError";
        error.code = 23;
        controller.abort(error);
      }, context.options.timeout);
      context.options.signal = controller.signal;
    }
    try {
      context.response = await fetch(
        context.request,
        context.options
      );
    } catch (error) {
      context.error = error;
      if (context.options.onRequestError) {
        await callHooks(
          context,
          context.options.onRequestError
        );
      }
      return await onError(context);
    } finally {
      if (abortTimeout) {
        clearTimeout(abortTimeout);
      }
    }
    const hasBody = (context.response.body || // https://github.com/unjs/ofetch/issues/324
    // https://github.com/unjs/ofetch/issues/294
    // https://github.com/JakeChampion/fetch/issues/1454
    context.response._bodyInit) && !nullBodyResponses.has(context.response.status) && context.options.method !== "HEAD";
    if (hasBody) {
      const responseType = (context.options.parseResponse ? "json" : context.options.responseType) || detectResponseType(context.response.headers.get("content-type") || "");
      switch (responseType) {
        case "json": {
          const data = await context.response.text();
          const parseFunction = context.options.parseResponse || destr;
          context.response._data = parseFunction(data);
          break;
        }
        case "stream": {
          context.response._data = context.response.body || context.response._bodyInit;
          break;
        }
        default: {
          context.response._data = await context.response[responseType]();
        }
      }
    }
    if (context.options.onResponse) {
      await callHooks(
        context,
        context.options.onResponse
      );
    }
    if (!context.options.ignoreResponseError && context.response.status >= 400 && context.response.status < 600) {
      if (context.options.onResponseError) {
        await callHooks(
          context,
          context.options.onResponseError
        );
      }
      return await onError(context);
    }
    return context.response;
  };
  const $fetch = async function $fetch2(request, options) {
    const r = await $fetchRaw(request, options);
    return r._data;
  };
  $fetch.raw = $fetchRaw;
  $fetch.native = (...args) => fetch(...args);
  $fetch.create = (defaultOptions = {}, customGlobalOptions = {}) => createFetch({
    ...globalOptions,
    ...customGlobalOptions,
    defaults: {
      ...globalOptions.defaults,
      ...customGlobalOptions.defaults,
      ...defaultOptions
    }
  });
  return $fetch;
}

function createNodeFetch() {
  const useKeepAlive = JSON.parse(process.env.FETCH_KEEP_ALIVE || "false");
  if (!useKeepAlive) {
    return l;
  }
  const agentOptions = { keepAlive: true };
  const httpAgent = new http.Agent(agentOptions);
  const httpsAgent = new https.Agent(agentOptions);
  const nodeFetchOptions = {
    agent(parsedURL) {
      return parsedURL.protocol === "http:" ? httpAgent : httpsAgent;
    }
  };
  return function nodeFetchWithKeepAlive(input, init) {
    return l(input, { ...nodeFetchOptions, ...init });
  };
}
const fetch = globalThis.fetch ? (...args) => globalThis.fetch(...args) : createNodeFetch();
const Headers$1 = globalThis.Headers || s;
const AbortController$1 = globalThis.AbortController || i;
const ofetch = createFetch({ fetch, Headers: Headers$1, AbortController: AbortController$1 });
const $fetch = ofetch;

function wrapToPromise(value) {
  if (!value || typeof value.then !== "function") {
    return Promise.resolve(value);
  }
  return value;
}
function asyncCall(function_, ...arguments_) {
  try {
    return wrapToPromise(function_(...arguments_));
  } catch (error) {
    return Promise.reject(error);
  }
}
function isPrimitive(value) {
  const type = typeof value;
  return value === null || type !== "object" && type !== "function";
}
function isPureObject(value) {
  const proto = Object.getPrototypeOf(value);
  return !proto || proto.isPrototypeOf(Object);
}
function stringify(value) {
  if (isPrimitive(value)) {
    return String(value);
  }
  if (isPureObject(value) || Array.isArray(value)) {
    return JSON.stringify(value);
  }
  if (typeof value.toJSON === "function") {
    return stringify(value.toJSON());
  }
  throw new Error("[unstorage] Cannot stringify value!");
}
const BASE64_PREFIX = "base64:";
function serializeRaw(value) {
  if (typeof value === "string") {
    return value;
  }
  return BASE64_PREFIX + base64Encode(value);
}
function deserializeRaw(value) {
  if (typeof value !== "string") {
    return value;
  }
  if (!value.startsWith(BASE64_PREFIX)) {
    return value;
  }
  return base64Decode(value.slice(BASE64_PREFIX.length));
}
function base64Decode(input) {
  if (globalThis.Buffer) {
    return Buffer.from(input, "base64");
  }
  return Uint8Array.from(
    globalThis.atob(input),
    (c) => c.codePointAt(0)
  );
}
function base64Encode(input) {
  if (globalThis.Buffer) {
    return Buffer.from(input).toString("base64");
  }
  return globalThis.btoa(String.fromCodePoint(...input));
}

const storageKeyProperties = [
  "has",
  "hasItem",
  "get",
  "getItem",
  "getItemRaw",
  "set",
  "setItem",
  "setItemRaw",
  "del",
  "remove",
  "removeItem",
  "getMeta",
  "setMeta",
  "removeMeta",
  "getKeys",
  "clear",
  "mount",
  "unmount"
];
const nonItemKeyProperties = /* @__PURE__ */ new Set([
  "getKeys",
  "clear",
  "mount",
  "unmount"
]);
function prefixStorage(storage, base) {
  if (base?.includes("?")) {
    throw new Error(`[unstorage] Invalid base: ${JSON.stringify(base)}`);
  }
  base = normalizeBaseKey(base);
  if (!base) {
    return storage;
  }
  const itemKey = (key) => {
    if (!normalizeKey$1(key)) {
      throw new Error(`[unstorage] Invalid key: ${JSON.stringify(key)}`);
    }
    return base + key;
  };
  const nsStorage = { ...storage };
  for (const property of storageKeyProperties) {
    nsStorage[property] = nonItemKeyProperties.has(property) ? (key = "", ...args) => (
      // @ts-ignore
      storage[property](base + key, ...args)
    ) : async (key = "", ...args) => (
      // @ts-ignore
      storage[property](itemKey(key), ...args)
    );
  }
  nsStorage.getKeys = (key = "", ...arguments_) => storage.getKeys(base + key, ...arguments_).then((keys) => keys.map((key2) => key2.slice(base.length)));
  nsStorage.keys = nsStorage.getKeys;
  nsStorage.getItems = async (items, commonOptions) => {
    const prefixedItems = items.map(
      (item) => typeof item === "string" ? itemKey(item) : { ...item, key: itemKey(item.key) }
    );
    const results = await storage.getItems(prefixedItems, commonOptions);
    return results.map((entry) => ({
      key: entry.key.slice(base.length),
      value: entry.value
    }));
  };
  nsStorage.setItems = async (items, commonOptions) => {
    const prefixedItems = items.map((item) => ({
      key: itemKey(item.key),
      value: item.value,
      options: item.options
    }));
    return storage.setItems(prefixedItems, commonOptions);
  };
  return nsStorage;
}
function normalizeKey$1(key) {
  if (!key) {
    return "";
  }
  return key.split("?")[0]?.replace(/[/\\]/g, ":").replace(/:+/g, ":").replace(/^:|:$/g, "") || "";
}
function hasDotSegment(key) {
  return key.split(":").some((segment) => segment === "." || segment === "..");
}
function joinKeys(...keys) {
  return normalizeKey$1(keys.join(":"));
}
function normalizeBaseKey(base) {
  base = normalizeKey$1(base);
  return base ? base + ":" : "";
}
function filterKeyByDepth(key, depth) {
  if (depth === void 0) {
    return true;
  }
  let substrCount = 0;
  let index = key.indexOf(":");
  while (index > -1) {
    substrCount++;
    index = key.indexOf(":", index + 1);
  }
  return substrCount <= depth;
}
function filterKeyByBase(key, base) {
  if (base) {
    return key.startsWith(base) && key[key.length - 1] !== "$";
  }
  return key[key.length - 1] !== "$";
}

function defineDriver$1(factory) {
  return factory;
}

const DRIVER_NAME$1 = "memory";
const memory = defineDriver$1(() => {
  const data = /* @__PURE__ */ new Map();
  return {
    name: DRIVER_NAME$1,
    getInstance: () => data,
    hasItem(key) {
      return data.has(key);
    },
    getItem(key) {
      return data.get(key) ?? null;
    },
    getItemRaw(key) {
      return data.get(key) ?? null;
    },
    setItem(key, value) {
      data.set(key, value);
    },
    setItemRaw(key, value) {
      data.set(key, value);
    },
    removeItem(key) {
      data.delete(key);
    },
    getKeys() {
      return [...data.keys()];
    },
    clear() {
      data.clear();
    },
    dispose() {
      data.clear();
    }
  };
});

function createStorage(options = {}) {
  const context = {
    mounts: { "": options.driver || memory() },
    mountpoints: [""],
    watching: false,
    watchListeners: [],
    unwatch: {}
  };
  const normalizeItemKey = (key) => {
    const normalizedKey = normalizeKey$1(key);
    if (!normalizedKey || hasDotSegment(normalizedKey)) {
      throw new Error(`[unstorage] Invalid key: ${JSON.stringify(key)}`);
    }
    return normalizedKey;
  };
  const normalizeBase = (base) => {
    const normalizedBase = normalizeBaseKey(base);
    if (hasDotSegment(normalizedBase)) {
      throw new Error(`[unstorage] Invalid base: ${JSON.stringify(base)}`);
    }
    return normalizedBase;
  };
  const getMount = (key) => {
    for (const base of context.mountpoints) {
      if (key.startsWith(base)) {
        return {
          base,
          relativeKey: key.slice(base.length),
          driver: context.mounts[base]
        };
      }
    }
    return {
      base: "",
      relativeKey: key,
      driver: context.mounts[""]
    };
  };
  const getMounts = (base, includeParent) => {
    return context.mountpoints.filter(
      (mountpoint) => mountpoint.startsWith(base) || includeParent && base.startsWith(mountpoint)
    ).map((mountpoint) => ({
      relativeBase: base.length > mountpoint.length ? base.slice(mountpoint.length) : void 0,
      mountpoint,
      driver: context.mounts[mountpoint]
    }));
  };
  const onChange = (event, key) => {
    if (!context.watching) {
      return;
    }
    key = normalizeKey$1(key);
    for (const listener of context.watchListeners) {
      listener(event, key);
    }
  };
  const startWatch = async () => {
    if (context.watching) {
      return;
    }
    context.watching = true;
    for (const mountpoint in context.mounts) {
      context.unwatch[mountpoint] = await watch(
        context.mounts[mountpoint],
        onChange,
        mountpoint
      );
    }
  };
  const stopWatch = async () => {
    if (!context.watching) {
      return;
    }
    for (const mountpoint in context.unwatch) {
      await context.unwatch[mountpoint]();
    }
    context.unwatch = {};
    context.watching = false;
  };
  const runBatch = (items, commonOptions, cb) => {
    const batches = /* @__PURE__ */ new Map();
    const getBatch = (mount) => {
      let batch = batches.get(mount.base);
      if (!batch) {
        batch = {
          driver: mount.driver,
          base: mount.base,
          items: []
        };
        batches.set(mount.base, batch);
      }
      return batch;
    };
    for (const item of items) {
      const isStringItem = typeof item === "string";
      const key = normalizeItemKey(isStringItem ? item : item.key);
      const value = isStringItem ? void 0 : item.value;
      const options2 = isStringItem || !item.options ? commonOptions : { ...commonOptions, ...item.options };
      const mount = getMount(key);
      getBatch(mount).items.push({
        key,
        value,
        relativeKey: mount.relativeKey,
        options: options2
      });
    }
    return Promise.all([...batches.values()].map((batch) => cb(batch))).then(
      (r) => r.flat()
    );
  };
  const storage = {
    // Item
    async hasItem(key, opts = {}) {
      key = normalizeItemKey(key);
      const { relativeKey, driver } = getMount(key);
      return asyncCall(driver.hasItem, relativeKey, opts);
    },
    async getItem(key, opts = {}) {
      key = normalizeItemKey(key);
      const { relativeKey, driver } = getMount(key);
      return asyncCall(driver.getItem, relativeKey, opts).then(
        (value) => destr(value)
      );
    },
    async getItems(items, commonOptions = {}) {
      return runBatch(items, commonOptions, (batch) => {
        if (batch.driver.getItems) {
          return asyncCall(
            batch.driver.getItems,
            batch.items.map((item) => ({
              key: item.relativeKey,
              options: item.options
            })),
            commonOptions
          ).then(
            (r) => r.map((item) => ({
              key: joinKeys(batch.base, item.key),
              value: destr(item.value)
            }))
          );
        }
        return Promise.all(
          batch.items.map((item) => {
            return asyncCall(
              batch.driver.getItem,
              item.relativeKey,
              item.options
            ).then((value) => ({
              key: item.key,
              value: destr(value)
            }));
          })
        );
      });
    },
    async getItemRaw(key, opts = {}) {
      key = normalizeItemKey(key);
      const { relativeKey, driver } = getMount(key);
      if (driver.getItemRaw) {
        return asyncCall(driver.getItemRaw, relativeKey, opts);
      }
      return asyncCall(driver.getItem, relativeKey, opts).then(
        (value) => deserializeRaw(value)
      );
    },
    async setItem(key, value, opts = {}) {
      if (value === void 0) {
        return storage.removeItem(key);
      }
      key = normalizeItemKey(key);
      const { relativeKey, driver } = getMount(key);
      if (!driver.setItem) {
        return;
      }
      await asyncCall(driver.setItem, relativeKey, stringify(value), opts);
      if (!driver.watch) {
        onChange("update", key);
      }
    },
    async setItems(items, commonOptions) {
      await runBatch(items, commonOptions, async (batch) => {
        if (batch.driver.setItems) {
          return asyncCall(
            batch.driver.setItems,
            batch.items.map((item) => ({
              key: item.relativeKey,
              value: stringify(item.value),
              options: item.options
            })),
            commonOptions
          );
        }
        if (!batch.driver.setItem) {
          return;
        }
        await Promise.all(
          batch.items.map((item) => {
            return asyncCall(
              batch.driver.setItem,
              item.relativeKey,
              stringify(item.value),
              item.options
            );
          })
        );
      });
    },
    async setItemRaw(key, value, opts = {}) {
      if (value === void 0) {
        return storage.removeItem(key, opts);
      }
      key = normalizeItemKey(key);
      const { relativeKey, driver } = getMount(key);
      if (driver.setItemRaw) {
        await asyncCall(driver.setItemRaw, relativeKey, value, opts);
      } else if (driver.setItem) {
        await asyncCall(driver.setItem, relativeKey, serializeRaw(value), opts);
      } else {
        return;
      }
      if (!driver.watch) {
        onChange("update", key);
      }
    },
    async removeItem(key, opts = {}) {
      if (typeof opts === "boolean") {
        opts = { removeMeta: opts };
      }
      key = normalizeItemKey(key);
      const { relativeKey, driver } = getMount(key);
      if (!driver.removeItem) {
        return;
      }
      await asyncCall(driver.removeItem, relativeKey, opts);
      if (opts.removeMeta || opts.removeMata) {
        await asyncCall(driver.removeItem, relativeKey + "$", opts);
      }
      if (!driver.watch) {
        onChange("remove", key);
      }
    },
    // Meta
    async getMeta(key, opts = {}) {
      if (typeof opts === "boolean") {
        opts = { nativeOnly: opts };
      }
      key = normalizeItemKey(key);
      const { relativeKey, driver } = getMount(key);
      const meta = /* @__PURE__ */ Object.create(null);
      if (driver.getMeta) {
        Object.assign(meta, await asyncCall(driver.getMeta, relativeKey, opts));
      }
      if (!opts.nativeOnly) {
        const value = await asyncCall(
          driver.getItem,
          relativeKey + "$",
          opts
        ).then((value_) => destr(value_));
        if (value && typeof value === "object") {
          if (typeof value.atime === "string") {
            value.atime = new Date(value.atime);
          }
          if (typeof value.mtime === "string") {
            value.mtime = new Date(value.mtime);
          }
          Object.assign(meta, value);
        }
      }
      return meta;
    },
    async setMeta(key, value, opts = {}) {
      return this.setItem(normalizeItemKey(key) + "$", value, opts);
    },
    async removeMeta(key, opts = {}) {
      return this.removeItem(normalizeItemKey(key) + "$", opts);
    },
    // Keys
    async getKeys(base, opts = {}) {
      base = normalizeBase(base);
      const mounts = getMounts(base, true);
      let maskedMounts = [];
      const allKeys = [];
      let allMountsSupportMaxDepth = true;
      for (const mount of mounts) {
        if (!mount.driver.flags?.maxDepth) {
          allMountsSupportMaxDepth = false;
        }
        const rawKeys = await asyncCall(
          mount.driver.getKeys,
          mount.relativeBase,
          opts
        );
        for (const key of rawKeys) {
          const fullKey = mount.mountpoint + normalizeKey$1(key);
          if (!maskedMounts.some((p) => fullKey.startsWith(p))) {
            allKeys.push(fullKey);
          }
        }
        maskedMounts = [
          mount.mountpoint,
          ...maskedMounts.filter((p) => !p.startsWith(mount.mountpoint))
        ];
      }
      const shouldFilterByDepth = opts.maxDepth !== void 0 && !allMountsSupportMaxDepth;
      return allKeys.filter(
        (key) => (!shouldFilterByDepth || filterKeyByDepth(key, opts.maxDepth)) && filterKeyByBase(key, base)
      );
    },
    // Utils
    async clear(base, opts = {}) {
      base = normalizeBase(base);
      await Promise.all(
        getMounts(base, false).map(async (m) => {
          if (m.driver.clear) {
            return asyncCall(m.driver.clear, m.relativeBase, opts);
          }
          if (m.driver.removeItem) {
            const keys = await m.driver.getKeys(m.relativeBase || "", opts);
            return Promise.all(
              keys.map((key) => m.driver.removeItem(key, opts))
            );
          }
        })
      );
    },
    async dispose() {
      await Promise.all(
        Object.values(context.mounts).map((driver) => dispose(driver))
      );
    },
    async watch(callback) {
      await startWatch();
      context.watchListeners.push(callback);
      return async () => {
        context.watchListeners = context.watchListeners.filter(
          (listener) => listener !== callback
        );
        if (context.watchListeners.length === 0) {
          await stopWatch();
        }
      };
    },
    async unwatch() {
      context.watchListeners = [];
      await stopWatch();
    },
    // Mount
    mount(base, driver) {
      base = normalizeBase(base);
      if (base && context.mounts[base]) {
        throw new Error(`already mounted at ${base}`);
      }
      if (base) {
        context.mountpoints.push(base);
        context.mountpoints.sort((a, b) => b.length - a.length);
      }
      context.mounts[base] = driver;
      if (context.watching) {
        Promise.resolve(watch(driver, onChange, base)).then((unwatcher) => {
          context.unwatch[base] = unwatcher;
        }).catch(console.error);
      }
      return storage;
    },
    async unmount(base, _dispose = true) {
      base = normalizeBaseKey(base);
      if (!base || !context.mounts[base]) {
        return;
      }
      if (context.watching && base in context.unwatch) {
        context.unwatch[base]?.();
        delete context.unwatch[base];
      }
      if (_dispose) {
        await dispose(context.mounts[base]);
      }
      context.mountpoints = context.mountpoints.filter((key) => key !== base);
      delete context.mounts[base];
    },
    getMount(key = "") {
      key = normalizeKey$1(key) + ":";
      const m = getMount(key);
      return {
        driver: m.driver,
        base: m.base
      };
    },
    getMounts(base = "", opts = {}) {
      base = normalizeKey$1(base);
      const mounts = getMounts(base, opts.parents);
      return mounts.map((m) => ({
        driver: m.driver,
        base: m.mountpoint
      }));
    },
    // Aliases
    keys: (base, opts = {}) => storage.getKeys(base, opts),
    get: (key, opts = {}) => storage.getItem(key, opts),
    set: (key, value, opts = {}) => storage.setItem(key, value, opts),
    has: (key, opts = {}) => storage.hasItem(key, opts),
    del: (key, opts = {}) => storage.removeItem(key, opts),
    remove: (key, opts = {}) => storage.removeItem(key, opts)
  };
  return storage;
}
function watch(driver, onChange, base) {
  return driver.watch ? driver.watch((event, key) => onChange(event, base + key)) : () => {
  };
}
async function dispose(driver) {
  if (typeof driver.dispose === "function") {
    await asyncCall(driver.dispose);
  }
}

const _assets = {

};

const normalizeKey = function normalizeKey(key) {
  if (!key) {
    return "";
  }
  return key.split("?")[0]?.replace(/[/\\]/g, ":").replace(/:+/g, ":").replace(/^:|:$/g, "") || "";
};

const assets$1 = {
  getKeys() {
    return Promise.resolve(Object.keys(_assets))
  },
  hasItem (id) {
    id = normalizeKey(id);
    return Promise.resolve(id in _assets)
  },
  getItem (id) {
    id = normalizeKey(id);
    return Promise.resolve(_assets[id] ? _assets[id].import() : null)
  },
  getMeta (id) {
    id = normalizeKey(id);
    return Promise.resolve(_assets[id] ? _assets[id].meta : {})
  }
};

function defineDriver(factory) {
  return factory;
}
function createError(driver, message, opts) {
  const err = new Error(`[unstorage] [${driver}] ${message}`, opts);
  if (Error.captureStackTrace) {
    Error.captureStackTrace(err, createError);
  }
  return err;
}
function createRequiredError(driver, name) {
  if (Array.isArray(name)) {
    return createError(
      driver,
      `Missing some of the required options ${name.map((n) => "`" + n + "`").join(", ")}`
    );
  }
  return createError(driver, `Missing required option \`${name}\`.`);
}

function ignoreNotfound(err) {
  return err.code === "ENOENT" || err.code === "EISDIR" ? null : err;
}
function ignoreExists(err) {
  return err.code === "EEXIST" ? null : err;
}
async function writeFile(path, data, encoding) {
  await ensuredir(dirname$1(path));
  return promises.writeFile(path, data, encoding);
}
function readFile(path, encoding) {
  return promises.readFile(path, encoding ?? null).catch(ignoreNotfound);
}
function unlink(path) {
  return promises.unlink(path).catch(ignoreNotfound);
}
function readdir(dir) {
  return promises.readdir(dir, { withFileTypes: true }).catch(ignoreNotfound).then((r) => r || []);
}
async function ensuredir(dir) {
  if (existsSync(dir)) {
    return;
  }
  await ensuredir(dirname$1(dir)).catch(ignoreExists);
  await promises.mkdir(dir).catch(ignoreExists);
}
async function readdirRecursive(dir, ignore, maxDepth) {
  if (ignore && ignore(dir)) {
    return [];
  }
  const entries = await readdir(dir);
  const files = [];
  await Promise.all(
    entries.map(async (entry) => {
      const entryPath = resolve$1(dir, entry.name);
      if (entry.isDirectory()) {
        if (maxDepth === void 0 || maxDepth > 0) {
          const dirFiles = await readdirRecursive(
            entryPath,
            ignore,
            maxDepth === void 0 ? void 0 : maxDepth - 1
          );
          files.push(...dirFiles.map((f) => entry.name + "/" + f));
        }
      } else {
        if (!(ignore && ignore(entry.name))) {
          files.push(entry.name);
        }
      }
    })
  );
  return files;
}
async function rmRecursive(dir) {
  const entries = await readdir(dir);
  await Promise.all(
    entries.map((entry) => {
      const entryPath = resolve$1(dir, entry.name);
      if (entry.isDirectory()) {
        return rmRecursive(entryPath).then(() => promises.rmdir(entryPath));
      } else {
        return promises.unlink(entryPath);
      }
    })
  );
}

const PATH_TRAVERSE_RE = /\.\.:|\.\.$/;
const DRIVER_NAME = "fs-lite";
const unstorage_47drivers_47fs_45lite = defineDriver((opts = {}) => {
  if (!opts.base) {
    throw createRequiredError(DRIVER_NAME, "base");
  }
  opts.base = resolve$1(opts.base);
  const r = (key) => {
    if (PATH_TRAVERSE_RE.test(key)) {
      throw createError(
        DRIVER_NAME,
        `Invalid key: ${JSON.stringify(key)}. It should not contain .. segments`
      );
    }
    const resolved = join(opts.base, key.replace(/:/g, "/"));
    return resolved;
  };
  return {
    name: DRIVER_NAME,
    options: opts,
    flags: {
      maxDepth: true
    },
    hasItem(key) {
      return existsSync(r(key));
    },
    getItem(key) {
      return readFile(r(key), "utf8");
    },
    getItemRaw(key) {
      return readFile(r(key));
    },
    async getMeta(key) {
      const { atime, mtime, size, birthtime, ctime } = await promises.stat(r(key)).catch(() => ({}));
      return { atime, mtime, size, birthtime, ctime };
    },
    setItem(key, value) {
      if (opts.readOnly) {
        return;
      }
      return writeFile(r(key), value, "utf8");
    },
    setItemRaw(key, value) {
      if (opts.readOnly) {
        return;
      }
      return writeFile(r(key), value);
    },
    removeItem(key) {
      if (opts.readOnly) {
        return;
      }
      return unlink(r(key));
    },
    getKeys(_base, topts) {
      return readdirRecursive(r("."), opts.ignore, topts?.maxDepth);
    },
    async clear() {
      if (opts.readOnly || opts.noClear) {
        return;
      }
      await rmRecursive(r("."));
    }
  };
});

const storage = createStorage({});

storage.mount('/assets', assets$1);

storage.mount('data', unstorage_47drivers_47fs_45lite({"driver":"fsLite","base":"./.data/kv"}));

function useStorage(base = "") {
  return base ? prefixStorage(storage, base) : storage;
}

function serialize$2(input) {
	if (typeof input === "string") return `'${input}'`;
	return new Serializer().serialize(input);
}
const asciiOrder = " _-,;:!?.'\"()[]{}@*/\\&#%`^+<=>|~$0123456789abcdefghijklmnopqrstuvwxyz";
const asciiWeights = /*@__PURE__*/ (function() {
	const weights = /* @__PURE__ */ new Uint8Array(128);
	for (let i = 0; i < 69; i++) weights[asciiOrder.charCodeAt(i)] = i + 1;
	for (let code = 65; code <= 90; code++) weights[code] = weights[code + 32];
	return weights;
})();
function compareStrings(a, b) {
	if (a === b) return 0;
	const length = Math.min(a.length, b.length);
	let tieBreaker = 0;
	for (let i = 0; i < length; i++) {
		const codeA = a.charCodeAt(i);
		const codeB = b.charCodeAt(i);
		if (codeA === codeB) continue;
		const weightA = codeA < 128 && asciiWeights[codeA] ? asciiWeights[codeA] : codeA + 128;
		const weightB = codeB < 128 && asciiWeights[codeB] ? asciiWeights[codeB] : codeB + 128;
		if (weightA !== weightB) return weightA < weightB ? -1 : 1;
		if (tieBreaker === 0) tieBreaker = codeA > codeB ? -1 : 1;
	}
	if (a.length !== b.length) return a.length < b.length ? -1 : 1;
	return tieBreaker;
}
const Serializer = /*@__PURE__*/ (function() {
	class Serializer {
		#context = /* @__PURE__ */ new Map();
		compare(a, b) {
			const typeA = typeof a;
			const typeB = typeof b;
			if (typeA === "string" && typeB === "string") return compareStrings(a, b);
			if (typeA === "number" && typeB === "number") return a - b;
			return compareStrings(this.serialize(a, true), this.serialize(b, true));
		}
		serialize(value, noQuotes) {
			if (value === null) return "null";
			switch (typeof value) {
				case "string": return noQuotes ? value : `'${value}'`;
				case "bigint": return `${value}n`;
				case "object": return this.$object(value);
				case "function": return this.$function(value);
			}
			return String(value);
		}
		serializeObject(object) {
			const objString = Object.prototype.toString.call(object);
			if (objString !== "[object Object]") return this.serializeBuiltInType(objString.length < 10 ? `unknown:${objString}` : objString.slice(8, -1), object);
			const constructor = object.constructor;
			const objName = constructor === Object || constructor === void 0 ? "" : constructor.name;
			if (objName !== "" && globalThis[objName] === constructor) return this.serializeBuiltInType(objName, object);
			if ("toJSON" in object && typeof object.toJSON === "function") {
				const json = object.toJSON();
				return objName + (json !== null && typeof json === "object" ? this.$object(json) : `(${this.serialize(json)})`);
			}
			const keys = Object.keys(object).sort(compareStrings);
			let content = `${objName}{`;
			for (let i = 0; i < keys.length; i++) {
				const key = keys[i];
				content += `${key}:${this.serialize(object[key])}`;
				if (i < keys.length - 1) content += ",";
			}
			return content + "}";
		}
		serializeBuiltInType(type, object) {
			const handler = this["$" + type];
			if (handler) return handler.call(this, object);
			if (typeof object.entries === "function") return this.serializeObjectEntries(type, object.entries());
			throw new Error(`Cannot serialize ${type}`);
		}
		serializeObjectEntries(type, entries) {
			const sortedEntries = Array.from(entries).sort((a, b) => this.compare(a[0], b[0]));
			let content = `${type}{`;
			for (let i = 0; i < sortedEntries.length; i++) {
				const [key, value] = sortedEntries[i];
				content += `${this.serialize(key, true)}:${this.serialize(value)}`;
				if (i < sortedEntries.length - 1) content += ",";
			}
			return content + "}";
		}
		$object(object) {
			let content = this.#context.get(object);
			if (content === void 0) {
				this.#context.set(object, `#${this.#context.size}`);
				content = this.serializeObject(object);
				this.#context.set(object, content);
			}
			return content;
		}
		$function(fn) {
			const fnStr = Function.prototype.toString.call(fn);
			if (fnStr.slice(-15) === "[native code] }") return `${fn.name || ""}()[native]`;
			return `${fn.name}(${fn.length})${fnStr.replace(/\s*\n\s*/g, "")}`;
		}
		$Array(arr) {
			let content = "[";
			for (let i = 0; i < arr.length; i++) {
				content += this.serialize(arr[i]);
				if (i < arr.length - 1) content += ",";
			}
			return content + "]";
		}
		$Date(date) {
			try {
				return `Date(${date.toISOString()})`;
			} catch {
				return `Date(null)`;
			}
		}
		$ArrayBuffer(arr) {
			return `ArrayBuffer[${new Uint8Array(arr).join(",")}]`;
		}
		$Set(set) {
			return `Set${this.$Array(Array.from(set).sort((a, b) => this.compare(a, b)))}`;
		}
		$Map(map) {
			return this.serializeObjectEntries("Map", map.entries());
		}
	}
	for (const type of [
		"Error",
		"RegExp",
		"URL"
	]) Serializer.prototype["$" + type] = function(val) {
		return `${type}(${val})`;
	};
	for (const type of [
		"Int8Array",
		"Uint8Array",
		"Uint8ClampedArray",
		"Int16Array",
		"Uint16Array",
		"Int32Array",
		"Uint32Array",
		"Float32Array",
		"Float64Array"
	]) Serializer.prototype["$" + type] = function(arr) {
		return `${type}[${arr.join(",")}]`;
	};
	for (const type of ["BigInt64Array", "BigUint64Array"]) Serializer.prototype["$" + type] = function(arr) {
		return `${type}[${arr.join("n,")}${arr.length > 0 ? "n" : ""}]`;
	};
	return Serializer;
})();
function isEqual(object1, object2) {
	if (object1 === object2) return true;
	if (serialize$2(object1) === serialize$2(object2)) return true;
	return false;
}

const fastHash = /*@__PURE__*/ (() => globalThis.process?.getBuiltinModule?.("crypto")?.hash)();
const algorithm = "sha256";
const encoding = "base64url";
function digest(data) {
	if (fastHash) return fastHash(algorithm, data, encoding);
	const h = createHash(algorithm).update(data);
	return globalThis.process?.versions?.webcontainer ? h.digest().toString(encoding) : h.digest(encoding);
}

const Hasher = /* @__PURE__ */ (() => {
  class Hasher2 {
    buff = "";
    #context = /* @__PURE__ */ new Map();
    write(str) {
      this.buff += str;
    }
    dispatch(value) {
      const type = value === null ? "null" : typeof value;
      return this[type](value);
    }
    object(object) {
      if (object && typeof object.toJSON === "function") {
        return this.object(object.toJSON());
      }
      const objString = Object.prototype.toString.call(object);
      let objType = "";
      const objectLength = objString.length;
      objType = objectLength < 10 ? "unknown:[" + objString + "]" : objString.slice(8, objectLength - 1);
      objType = objType.toLowerCase();
      let objectNumber = null;
      if ((objectNumber = this.#context.get(object)) === void 0) {
        this.#context.set(object, this.#context.size);
      } else {
        return this.dispatch("[CIRCULAR:" + objectNumber + "]");
      }
      if (typeof Buffer !== "undefined" && Buffer.isBuffer && Buffer.isBuffer(object)) {
        this.write("buffer:");
        return this.write(object.toString("utf8"));
      }
      if (objType !== "object" && objType !== "function" && objType !== "asyncfunction") {
        if (this[objType]) {
          this[objType](object);
        } else {
          this.unknown(object, objType);
        }
      } else {
        const keys = Object.keys(object).sort();
        const extraKeys = [];
        this.write("object:" + (keys.length + extraKeys.length) + ":");
        const dispatchForKey = (key) => {
          this.dispatch(key);
          this.write(":");
          this.dispatch(object[key]);
          this.write(",");
        };
        for (const key of keys) {
          dispatchForKey(key);
        }
        for (const key of extraKeys) {
          dispatchForKey(key);
        }
      }
    }
    array(arr, unordered) {
      unordered = unordered === void 0 ? false : unordered;
      this.write("array:" + arr.length + ":");
      if (!unordered || arr.length <= 1) {
        for (const entry of arr) {
          this.dispatch(entry);
        }
        return;
      }
      const contextAdditions = /* @__PURE__ */ new Map();
      const entries = arr.map((entry) => {
        const hasher = new Hasher2();
        hasher.dispatch(entry);
        for (const [key, value] of hasher.#context) {
          contextAdditions.set(key, value);
        }
        return hasher.toString();
      });
      this.#context = contextAdditions;
      entries.sort();
      return this.array(entries, false);
    }
    date(date) {
      return this.write("date:" + date.toJSON());
    }
    symbol(sym) {
      return this.write("symbol:" + sym.toString());
    }
    unknown(value, type) {
      this.write(type);
      if (!value) {
        return;
      }
      this.write(":");
      if (value && typeof value.entries === "function") {
        return this.array(
          [...value.entries()],
          true
          /* ordered */
        );
      }
    }
    error(err) {
      return this.write("error:" + err.toString());
    }
    boolean(bool) {
      return this.write("bool:" + bool);
    }
    string(string) {
      this.write("string:" + string.length + ":");
      this.write(string);
    }
    function(fn) {
      this.write("fn:");
      if (isNativeFunction(fn)) {
        this.dispatch("[native]");
      } else {
        this.dispatch(fn.toString());
      }
    }
    number(number) {
      return this.write("number:" + number);
    }
    null() {
      return this.write("Null");
    }
    undefined() {
      return this.write("Undefined");
    }
    regexp(regex) {
      return this.write("regex:" + regex.toString());
    }
    arraybuffer(arr) {
      this.write("arraybuffer:");
      return this.dispatch(new Uint8Array(arr));
    }
    url(url) {
      return this.write("url:" + url.toString());
    }
    map(map) {
      this.write("map:");
      const arr = [...map];
      return this.array(arr, false);
    }
    set(set) {
      this.write("set:");
      const arr = [...set];
      return this.array(arr, false);
    }
    bigint(number) {
      return this.write("bigint:" + number.toString());
    }
  }
  for (const type of [
    "uint8array",
    "uint8clampedarray",
    "unt8array",
    "uint16array",
    "unt16array",
    "uint32array",
    "unt32array",
    "float32array",
    "float64array"
  ]) {
    Hasher2.prototype[type] = function(arr) {
      this.write(type + ":");
      return this.array([...arr], false);
    };
  }
  function isNativeFunction(f) {
    if (typeof f !== "function") {
      return false;
    }
    return Function.prototype.toString.call(f).slice(
      -15
      /* "[native code] }".length */
    ) === "[native code] }";
  }
  return Hasher2;
})();
function serialize$1(object) {
  const hasher = new Hasher();
  hasher.dispatch(object);
  return hasher.buff;
}
function hash(value) {
  return digest(typeof value === "string" ? value : serialize$1(value)).replace(/[-_]/g, "").slice(0, 10);
}

function defaultCacheOptions() {
  return {
    name: "_",
    base: "/cache",
    swr: true,
    maxAge: 1
  };
}
const MAX_WRITE_HOLD_MS = 3e4;
function defineCachedFunction(fn, opts = {}) {
  opts = { ...defaultCacheOptions(), ...opts };
  const pending = {};
  const heldUntil = /* @__PURE__ */ new WeakMap();
  const group = opts.group || "nitro/functions";
  const name = opts.name || fn.name || "_";
  const integrity = opts.integrity || hash([fn, opts]);
  const validate = opts.validate || ((entry) => entry.value !== void 0);
  async function get(key, resolver, shouldInvalidateCache, event) {
    const cacheKey = [opts.base, group, name, key + ".json"].filter(Boolean).join(":").replace(/:\/$/, ":index");
    let entry = await useStorage().getItem(cacheKey).catch((error) => {
      console.error(`[cache] Cache read error.`, error);
      useNitroApp().captureError(error, { event, tags: ["cache"] });
    }) || {};
    if (typeof entry !== "object") {
      entry = {};
      const error = new Error("Malformed data read from cache.");
      console.error("[cache]", error);
      useNitroApp().captureError(error, { event, tags: ["cache"] });
    }
    const ttl = (opts.maxAge ?? 0) * 1e3;
    if (ttl) {
      entry.expires = Date.now() + ttl;
    }
    const expired = shouldInvalidateCache || entry.integrity !== integrity || ttl && Date.now() - (entry.mtime || 0) > ttl || validate(entry) === false;
    const _resolve = async () => {
      let isPending = pending[key];
      if (isPending && heldUntil.has(isPending) && (shouldInvalidateCache || Date.now() > heldUntil.get(isPending))) {
        delete pending[key];
        isPending = void 0;
      }
      if (!isPending) {
        if (entry.value !== void 0 && (opts.staleMaxAge || 0) >= 0 && opts.swr === false) {
          entry.value = void 0;
          entry.integrity = void 0;
          entry.mtime = void 0;
          entry.expires = void 0;
        }
        pending[key] = (async () => resolver())();
      }
      const current = pending[key];
      const release = () => {
        if (pending[key] === current) {
          delete pending[key];
        }
      };
      try {
        entry.value = await current;
      } catch (error) {
        if (!isPending) {
          release();
        }
        throw error;
      }
      if (!isPending) {
        let isWriting = false;
        try {
          entry.mtime = Date.now();
          entry.integrity = integrity;
          if (validate(entry) === false) {
            if (opts._removeStaleOnInvalid?.(entry)) {
              const promise = useStorage().removeItem(cacheKey).catch((error) => {
                console.error(`[cache] Cache remove error.`, error);
                useNitroApp().captureError(error, {
                  event,
                  tags: ["cache"]
                });
              });
              if (event?.waitUntil) {
                event.waitUntil(promise);
              }
            }
          } else {
            heldUntil.set(
              current,
              entry.mtime + Math.min(MAX_WRITE_HOLD_MS, ttl || Infinity)
            );
            let setOpts;
            if (opts.maxAge && !opts.swr) {
              setOpts = { ttl: opts.maxAge };
            }
            const promise = useStorage().setItem(cacheKey, entry, setOpts).catch((error) => {
              console.error(`[cache] Cache write error.`, error);
              useNitroApp().captureError(error, { event, tags: ["cache"] });
            }).finally(release);
            isWriting = true;
            if (event?.waitUntil) {
              event.waitUntil(promise);
            }
          }
        } finally {
          if (!isWriting) {
            release();
          }
        }
      }
    };
    const _resolvePromise = expired ? _resolve() : Promise.resolve();
    if (entry.value === void 0) {
      await _resolvePromise;
    } else if (expired && event && event.waitUntil) {
      event.waitUntil(_resolvePromise);
    }
    if (opts.swr && validate(entry) !== false) {
      _resolvePromise.catch((error) => {
        console.error(`[cache] SWR handler error.`, error);
        useNitroApp().captureError(error, { event, tags: ["cache"] });
      });
      return entry;
    }
    return _resolvePromise.then(() => entry);
  }
  return async (...args) => {
    const shouldBypassCache = await opts.shouldBypassCache?.(...args);
    if (shouldBypassCache) {
      return fn(...args);
    }
    const key = await (opts.getKey || getKey)(...args);
    const shouldInvalidateCache = await opts.shouldInvalidateCache?.(...args);
    const entry = await get(
      key,
      () => fn(...args),
      shouldInvalidateCache,
      args[0] && isEvent(args[0]) ? args[0] : void 0
    );
    let value = entry.value;
    if (opts.transform) {
      value = await opts.transform(entry, ...args) || value;
    }
    return value;
  };
}
function cachedFunction(fn, opts = {}) {
  return defineCachedFunction(fn, opts);
}
function getKey(...args) {
  return args.length > 0 ? hash(args) : "";
}
function escapeKey(key) {
  return String(key).replace(/\W/g, "");
}
function defineCachedEventHandler(handler, opts = defaultCacheOptions()) {
  const variableHeaderNames = (opts.varies || []).filter(Boolean).map((h) => h.toLowerCase()).sort();
  const _opts = {
    ...opts,
    getKey: async (event) => {
      const _methodSuffix = event.method === "HEAD" ? ":HEAD" : "";
      const customKey = await opts.getKey?.(event);
      if (customKey) {
        return escapeKey(customKey) + _methodSuffix;
      }
      const _path = event.node.req.originalUrl || event.node.req.url || event.path;
      let _pathname;
      try {
        _pathname = escapeKey(decodeURI(parseURL(_path).pathname)).slice(0, 16) || "index";
      } catch {
        _pathname = "-";
      }
      const _hashedPath = `${_pathname}.${hash(_path)}`;
      const _headers = variableHeaderNames.map((header) => [header, event.node.req.headers[header]]).map(([name, value]) => `${escapeKey(name)}.${hash(value)}`);
      return [_hashedPath, ..._headers].join(":") + _methodSuffix;
    },
    validate: (entry) => {
      if (!entry.value) {
        return false;
      }
      if (entry.value.code >= 400) {
        return false;
      }
      if (entry.value.body === void 0) {
        return false;
      }
      if (entry.value.headers.etag === "undefined" || entry.value.headers["last-modified"] === "undefined") {
        return false;
      }
      if (!isCacheableResponse(entry.value.headers, variableHeaderNames)) {
        return false;
      }
      return true;
    },
    _removeStaleOnInvalid: (entry) => !!entry.value && !isCacheableResponse(entry.value.headers, variableHeaderNames),
    group: opts.group || "nitro/handlers",
    integrity: opts.integrity || hash([handler, opts])
  };
  const _resolveResponse = async (incomingEvent) => {
    const variableHeaders = {};
    for (const header of variableHeaderNames) {
      const value = incomingEvent.node.req.headers[header];
      if (value !== void 0) {
        variableHeaders[header] = value;
      }
    }
    const reqProxy = cloneWithProxy(incomingEvent.node.req, {
      headers: variableHeaders
    });
    const resHeaders = {};
    let _resSendBody;
    const resProxy = cloneWithProxy(incomingEvent.node.res, {
      statusCode: 200,
      writableEnded: false,
      writableFinished: false,
      headersSent: false,
      closed: false,
      getHeader(name) {
        return resHeaders[name];
      },
      setHeader(name, value) {
        resHeaders[name] = value;
        return this;
      },
      getHeaderNames() {
        return Object.keys(resHeaders);
      },
      hasHeader(name) {
        return name in resHeaders;
      },
      removeHeader(name) {
        delete resHeaders[name];
      },
      appendHeader(name, value) {
        const values = [resHeaders[name], value].flat().filter((v) => v !== void 0).map(String);
        resHeaders[name] = values.length === 1 ? values[0] : values;
        return this;
      },
      getHeaders() {
        return resHeaders;
      },
      end(chunk, arg2, arg3) {
        if (typeof chunk === "string") {
          _resSendBody = chunk;
        }
        if (typeof arg2 === "function") {
          arg2();
        }
        if (typeof arg3 === "function") {
          arg3();
        }
        return this;
      },
      write(chunk, arg2, arg3) {
        if (typeof chunk === "string") {
          _resSendBody = chunk;
        }
        if (typeof arg2 === "function") {
          arg2(void 0);
        }
        if (typeof arg3 === "function") {
          arg3();
        }
        return true;
      },
      writeHead(statusCode, headers2) {
        this.statusCode = statusCode;
        if (headers2) {
          if (Array.isArray(headers2) || typeof headers2 === "string") {
            throw new TypeError("Raw headers  is not supported.");
          }
          for (const header in headers2) {
            const value = headers2[header];
            if (value !== void 0) {
              this.setHeader(header, value);
            }
          }
        }
        return this;
      }
    });
    const event = createEvent(reqProxy, resProxy);
    event._path = incomingEvent._path;
    event.fetch = (url, fetchOptions) => fetchWithEvent(event, url, fetchOptions, {
      fetch: useNitroApp().localFetch
    });
    event.$fetch = (url, fetchOptions) => fetchWithEvent(event, url, fetchOptions, {
      fetch: globalThis.$fetch
    });
    event.waitUntil = incomingEvent.waitUntil;
    event.context = incomingEvent.context;
    event.context.cache = {
      options: _opts
    };
    const body = await handler(event) || _resSendBody;
    const headers = event.node.res.getHeaders();
    headers.etag = String(headers.Etag || headers.etag || `W/"${hash(body)}"`);
    headers["last-modified"] = String(
      headers["Last-Modified"] || headers["last-modified"] || (/* @__PURE__ */ new Date()).toUTCString()
    );
    const cacheControl = [];
    if (!isCacheableResponse(headers, variableHeaderNames)) ; else if (opts.swr) {
      if (opts.maxAge) {
        cacheControl.push(`s-maxage=${opts.maxAge}`);
      }
      if (opts.staleMaxAge) {
        cacheControl.push(`stale-while-revalidate=${opts.staleMaxAge}`);
      } else {
        cacheControl.push("stale-while-revalidate");
      }
    } else if (opts.maxAge) {
      cacheControl.push(`max-age=${opts.maxAge}`);
    }
    if (cacheControl.length > 0) {
      headers["cache-control"] = cacheControl.join(", ");
    }
    const cacheEntry = {
      code: event.node.res.statusCode,
      headers,
      body
    };
    responseOrigins.set(cacheEntry, incomingEvent);
    return cacheEntry;
  };
  const _cachedHandler = cachedFunction(
    // Anonymous wrapper keeps the default cache name (`fn.name` fallback) unchanged
    (event) => _resolveResponse(event),
    _opts
  );
  return defineEventHandler(async (event) => {
    if (event.method !== "GET" && event.method !== "HEAD" || event.node.req.headers.range !== void 0) {
      return handler(event);
    }
    if (opts.headersOnly) {
      if (handleCacheHeaders(event, { maxAge: opts.maxAge })) {
        return;
      }
      return handler(event);
    }
    let response = await _cachedHandler(
      event
    );
    let isCacheable = isCacheableResponse(
      response.headers,
      variableHeaderNames
    );
    if (!isCacheable && responseOrigins.get(response) !== event) {
      response = await _resolveResponse(event);
      isCacheable = isCacheableResponse(response.headers, variableHeaderNames);
    }
    if (event.node.res.headersSent || event.node.res.writableEnded) {
      return response.body;
    }
    const isOrigin = responseOrigins.get(response) === event;
    if (isCacheable && handleCacheHeaders(event, {
      modifiedTime: new Date(response.headers["last-modified"]),
      etag: response.headers.etag,
      maxAge: opts.maxAge
    })) {
      return;
    }
    event.node.res.statusCode = response.code;
    for (const name in response.headers) {
      const value = response.headers[name];
      if (name.toLowerCase() === "set-cookie") {
        if (isOrigin && value !== void 0) {
          event.node.res.appendHeader(
            name,
            splitCookiesString(value)
          );
        }
      } else {
        if (value !== void 0) {
          event.node.res.setHeader(name, value);
        }
      }
    }
    return response.body;
  });
}
const responseOrigins = /* @__PURE__ */ new WeakMap();
function getHeaderValue(headers, name) {
  const values = [];
  for (const key in headers) {
    if (key.toLowerCase() === name) {
      const value = headers[key];
      if (value !== void 0) {
        values.push(Array.isArray(value) ? value.join(", ") : String(value));
      }
    }
  }
  return values.length > 0 ? values.join(", ") : void 0;
}
const VARY_IGNORED_HEADERS = /* @__PURE__ */ new Set(["accept-encoding"]);
function isCacheableResponse(headers, variableHeaderNames) {
  if (getHeaderValue(headers, "set-cookie") !== void 0) {
    return false;
  }
  const cacheControl = getHeaderValue(headers, "cache-control");
  if (cacheControl && /(?:^|[\s,])(?:private|no-store|no-cache)(?:$|[\s,=])/i.test(cacheControl)) {
    return false;
  }
  const vary = getHeaderValue(headers, "vary");
  if (vary) {
    for (const _name of vary.split(",")) {
      const name = _name.trim().toLowerCase();
      if (!name || VARY_IGNORED_HEADERS.has(name)) {
        continue;
      }
      if (name === "*" || !variableHeaderNames.includes(name)) {
        return false;
      }
    }
  }
  return true;
}
function cloneWithProxy(obj, overrides) {
  return new Proxy(obj, {
    get(target, property, receiver) {
      if (property in overrides) {
        return overrides[property];
      }
      return Reflect.get(target, property, receiver);
    },
    set(target, property, value, receiver) {
      if (property in overrides) {
        overrides[property] = value;
        return true;
      }
      return Reflect.set(target, property, value, receiver);
    }
  });
}
const cachedEventHandler = defineCachedEventHandler;

function klona(x) {
	if (typeof x !== 'object') return x;

	var k, tmp, str=Object.prototype.toString.call(x);

	if (str === '[object Object]') {
		if (x.constructor !== Object && typeof x.constructor === 'function') {
			tmp = new x.constructor();
			for (k in x) {
				if (x.hasOwnProperty(k) && tmp[k] !== x[k]) {
					tmp[k] = klona(x[k]);
				}
			}
		} else {
			tmp = {}; // null
			for (k in x) {
				if (k === '__proto__') {
					Object.defineProperty(tmp, k, {
						value: klona(x[k]),
						configurable: true,
						enumerable: true,
						writable: true,
					});
				} else {
					tmp[k] = klona(x[k]);
				}
			}
		}
		return tmp;
	}

	if (str === '[object Array]') {
		k = x.length;
		for (tmp=Array(k); k--;) {
			tmp[k] = klona(x[k]);
		}
		return tmp;
	}

	if (str === '[object Set]') {
		tmp = new Set;
		x.forEach(function (val) {
			tmp.add(klona(val));
		});
		return tmp;
	}

	if (str === '[object Map]') {
		tmp = new Map;
		x.forEach(function (val, key) {
			tmp.set(klona(key), klona(val));
		});
		return tmp;
	}

	if (str === '[object Date]') {
		return new Date(+x);
	}

	if (str === '[object RegExp]') {
		tmp = new RegExp(x.source, x.flags);
		tmp.lastIndex = x.lastIndex;
		return tmp;
	}

	if (str === '[object DataView]') {
		return new x.constructor( klona(x.buffer) );
	}

	if (str === '[object ArrayBuffer]') {
		return x.slice(0);
	}

	// ArrayBuffer.isView(x)
	// ~> `new` bcuz `Buffer.slice` => ref
	if (str.slice(-6) === 'Array]') {
		return new x.constructor(x);
	}

	return x;
}

const inlineAppConfig = {};



const appConfig = defuFn(inlineAppConfig);

const NUMBER_CHAR_RE = /\d/;
const STR_SPLITTERS = ["-", "_", "/", "."];
function isUppercase(char = "") {
  if (NUMBER_CHAR_RE.test(char)) {
    return void 0;
  }
  return char !== char.toLowerCase();
}
function splitByCase(str, separators) {
  const splitters = STR_SPLITTERS;
  const parts = [];
  if (!str || typeof str !== "string") {
    return parts;
  }
  let buff = "";
  let previousUpper;
  let previousSplitter;
  for (const char of str) {
    const isSplitter = splitters.includes(char);
    if (isSplitter === true) {
      parts.push(buff);
      buff = "";
      previousUpper = void 0;
      continue;
    }
    const isUpper = isUppercase(char);
    if (previousSplitter === false) {
      if (previousUpper === false && isUpper === true) {
        parts.push(buff);
        buff = char;
        previousUpper = isUpper;
        continue;
      }
      if (previousUpper === true && isUpper === false && buff.length > 1) {
        const lastChar = buff.at(-1);
        parts.push(buff.slice(0, Math.max(0, buff.length - 1)));
        buff = lastChar + char;
        previousUpper = isUpper;
        continue;
      }
    }
    buff += char;
    previousUpper = isUpper;
    previousSplitter = isSplitter;
  }
  parts.push(buff);
  return parts;
}
function kebabCase(str, joiner) {
  return str ? (Array.isArray(str) ? str : splitByCase(str)).map((p) => p.toLowerCase()).join(joiner) : "";
}
function snakeCase(str) {
  return kebabCase(str || "", "_");
}

const envKeys = /* @__PURE__ */ new Map();
const MAX_ENV_KEYS = 5e3;
function toEnvKey(key) {
  let envKey = envKeys.get(key);
  if (envKey === void 0) {
    envKey = snakeCase(key).toUpperCase();
    if (envKeys.size < MAX_ENV_KEYS) {
      envKeys.set(key, envKey);
    }
  }
  return envKey;
}
function getEnv(key, opts) {
  const envKey = toEnvKey(key);
  return destr(
    process.env[opts.prefix + envKey] ?? process.env[opts.altPrefix + envKey]
  );
}
function _isObject(input) {
  return typeof input === "object" && !Array.isArray(input);
}
function applyEnv(obj, opts, parentKey = "") {
  for (const key in obj) {
    const subKey = parentKey ? `${parentKey}_${key}` : key;
    const envValue = getEnv(subKey, opts);
    if (_isObject(obj[key])) {
      if (_isObject(envValue)) {
        obj[key] = { ...obj[key], ...envValue };
        applyEnv(obj[key], opts, subKey);
      } else if (envValue === void 0) {
        applyEnv(obj[key], opts, subKey);
      } else {
        obj[key] = envValue ?? obj[key];
      }
    } else {
      obj[key] = envValue ?? obj[key];
    }
    if (opts.envExpansion && typeof obj[key] === "string") {
      obj[key] = _expandFromEnv(obj[key]);
    }
  }
  return obj;
}
const envExpandRx = /\{\{([^{}]*)\}\}/g;
function _expandFromEnv(value) {
  return value.replace(envExpandRx, (match, key) => {
    return process.env[key] || match;
  });
}

const _inlineRuntimeConfig = {
  "app": {
    "baseURL": "/",
    "buildId": "3ca84b4e-7f33-4d85-8d23-cd20077ae312",
    "buildAssetsDir": "/_nuxt/",
    "cdnURL": ""
  },
  "nitro": {
    "envPrefix": "NUXT_",
    "routeRules": {
      "/__nuxt_error": {
        "cache": false
      },
      "/admin": {
        "redirect": {
          "to": "/admin-workspace",
          "statusCode": 307
        }
      },
      "/marketplaces": {
        "redirect": {
          "to": "/crm-marketplaces",
          "statusCode": 307
        }
      },
      "/booking/**": {
        "headers": {
          "X-Robots-Tag": "noindex,nofollow",
          "Referrer-Policy": "strict-origin-when-cross-origin"
        }
      },
      "/booking-manage/**": {
        "headers": {
          "X-Robots-Tag": "noindex,nofollow",
          "Cache-Control": "no-store",
          "Referrer-Policy": "no-referrer"
        }
      },
      "/courses/my": {
        "headers": {
          "X-Robots-Tag": "noindex,nofollow",
          "Cache-Control": "no-store",
          "Referrer-Policy": "no-referrer"
        }
      },
      "/courses/my/**": {
        "headers": {
          "X-Robots-Tag": "noindex,nofollow",
          "Cache-Control": "no-store",
          "Referrer-Policy": "no-referrer"
        }
      },
      "/media-library": {
        "headers": {
          "X-Robots-Tag": "noindex,nofollow"
        }
      },
      "/meeting-guest": {
        "headers": {
          "X-Robots-Tag": "noindex,nofollow",
          "Cache-Control": "no-store",
          "Referrer-Policy": "no-referrer"
        }
      },
      "/meeting-guest/**": {
        "headers": {
          "X-Robots-Tag": "noindex,nofollow",
          "Cache-Control": "no-store",
          "Referrer-Policy": "no-referrer"
        }
      },
      "/crm/**": {
        "headers": {
          "X-Robots-Tag": "noindex,nofollow",
          "Cache-Control": "no-store",
          "Referrer-Policy": "same-origin"
        }
      },
      "/crm/sw.js": {
        "headers": {
          "Cache-Control": "no-cache",
          "Content-Type": "text/javascript; charset=utf-8"
        }
      },
      "/crm/manifest.webmanifest": {
        "headers": {
          "Content-Type": "application/manifest+json"
        }
      },
      "/_nuxt/**": {
        "headers": {
          "cache-control": "public, max-age=31536000, immutable"
        }
      },
      "/admin/_payload.json": {
        "ssr": true,
        "redirect": {
          "to": "/admin-workspace",
          "statusCode": 307
        }
      },
      "/marketplaces/_payload.json": {
        "ssr": true,
        "redirect": {
          "to": "/crm-marketplaces",
          "statusCode": 307
        }
      },
      "/courses/my/_payload.json": {
        "ssr": true,
        "headers": {
          "X-Robots-Tag": "noindex,nofollow",
          "Cache-Control": "no-store",
          "Referrer-Policy": "no-referrer"
        }
      },
      "/media-library/_payload.json": {
        "ssr": true,
        "headers": {
          "X-Robots-Tag": "noindex,nofollow"
        }
      },
      "/meeting-guest/_payload.json": {
        "ssr": true,
        "headers": {
          "X-Robots-Tag": "noindex,nofollow",
          "Cache-Control": "no-store",
          "Referrer-Policy": "no-referrer"
        }
      },
      "/crm/sw.js/_payload.json": {
        "ssr": true,
        "headers": {
          "Cache-Control": "no-cache",
          "Content-Type": "text/javascript; charset=utf-8"
        }
      },
      "/crm/manifest.webmanifest/_payload.json": {
        "ssr": true,
        "headers": {
          "Content-Type": "application/manifest+json"
        }
      }
    }
  },
  "appSecret": "",
  "public": {
    "apiBase": "http://localhost:3000/api/v1",
    "apiProxyEnabled": "false",
    "apiRealtimePort": "",
    "siteUrl": "http://localhost:3001",
    "seoIndexingEnabled": "false",
    "lmsMediaOrigin": ""
  },
  "apiProxyBase": "",
  "seoApiBase": "http://localhost:3000/api/v1"
};
const envOptions = {
  prefix: "NITRO_",
  altPrefix: _inlineRuntimeConfig.nitro.envPrefix ?? process.env.NITRO_ENV_PREFIX ?? "_",
  envExpansion: _inlineRuntimeConfig.nitro.envExpansion ?? process.env.NITRO_ENV_EXPANSION ?? false
};
const _sharedRuntimeConfig = _deepFreeze(
  applyEnv(klona(_inlineRuntimeConfig), envOptions)
);
function useRuntimeConfig(event) {
  if (!event) {
    return _sharedRuntimeConfig;
  }
  if (event.context.nitro.runtimeConfig) {
    return event.context.nitro.runtimeConfig;
  }
  const runtimeConfig = klona(_inlineRuntimeConfig);
  applyEnv(runtimeConfig, envOptions);
  event.context.nitro.runtimeConfig = runtimeConfig;
  return runtimeConfig;
}
_deepFreeze(klona(appConfig));
function _deepFreeze(object) {
  const propNames = Object.getOwnPropertyNames(object);
  for (const name of propNames) {
    const value = object[name];
    if (value && typeof value === "object") {
      _deepFreeze(value);
    }
  }
  return Object.freeze(object);
}
new Proxy(/* @__PURE__ */ Object.create(null), {
  get: (_, prop) => {
    console.warn(
      "Please use `useRuntimeConfig()` instead of accessing config directly."
    );
    const runtimeConfig = useRuntimeConfig();
    if (prop in runtimeConfig) {
      return runtimeConfig[prop];
    }
    return void 0;
  }
});

const MAX_DECODE_PASSES = 8;
const PERCENT_ESCAPE_RE = /%([\da-f]{2})/gi;
const HAS_PERCENT_ESCAPE_RE = /%[\da-f]{2}/i;
function canonicalizePath(pathname) {
  let path = pathname;
  for (let pass = 0; HAS_PERCENT_ESCAPE_RE.test(path); pass++) {
    if (pass >= MAX_DECODE_PASSES) {
      return void 0;
    }
    path = path.replace(
      PERCENT_ESCAPE_RE,
      (_, hex) => String.fromCharCode(Number.parseInt(hex, 16))
    );
  }
  const segments = [];
  for (const segment of path.replace(/\\/g, "/").split("/")) {
    if (segment === "" || segment === ".") {
      continue;
    }
    if (segment === "..") {
      segments.pop();
      continue;
    }
    segments.push(segment);
  }
  return "/" + segments.join("/");
}
function whatwgPathname(pathname) {
  try {
    return new URL(pathname, "http://_").pathname;
  } catch {
    return void 0;
  }
}
const READINGS = [
  (p) => canonicalizePath(p),
  (p) => {
    const whatwg = whatwgPathname(p);
    return whatwg === void 0 ? void 0 : canonicalizePath(whatwg);
  }
];
function getPathReadings(pathname) {
  return [.../* @__PURE__ */ new Set([pathname, ...READINGS.map((read) => read(pathname))])];
}
function isPathInScope(pathname, base) {
  if (!base || base === "/") {
    return true;
  }
  for (const read of READINGS) {
    const canonicalBase = read(base);
    const canonical = read(pathname);
    if (canonicalBase === void 0 || canonical === void 0) {
      return false;
    }
    if (canonicalBase === "/") {
      continue;
    }
    if (canonical !== canonicalBase && !canonical.startsWith(canonicalBase + "/")) {
      return false;
    }
  }
  return true;
}
function isTargetInScope(target, targetBase) {
  return isPathInScope(
    parseURL(target).pathname || "/",
    parseURL(targetBase).pathname || ""
  );
}
const LEADING_SEPARATORS_RE = (
  // eslint-disable-next-line no-control-regex
  /^(?:[\u0000-\u0020/\\]|%(?:2f|5c|[01][\da-f]|20))+/i
);
function normalizeRedirectPath(path) {
  return path.replace(LEADING_SEPARATORS_RE, "/");
}
function resolveRedirectTarget(path, to, stripBase) {
  if (!to.endsWith("/**")) {
    return path.includes("?") ? withQuery(to, getQuery(path)) : to;
  }
  let targetPath = path;
  if (stripBase) {
    if (!isPathInScope(path.split("?")[0], stripBase)) {
      return void 0;
    }
    targetPath = withoutBase(targetPath, stripBase);
  }
  targetPath = normalizeRedirectPath(targetPath);
  const targetBase = to.slice(0, -3);
  if (targetBase && targetBase !== "/" && !isPathInScope(joinURL("/_", targetPath.split("?")[0]), "/_")) {
    return void 0;
  }
  let target = joinURL(targetBase, targetPath);
  if (!targetBase || targetBase === "/") {
    target = normalizeRedirectPath(target);
    if (!target.startsWith("/")) {
      target = "/" + target;
    }
  }
  if (!isTargetInScope(target, targetBase)) {
    return void 0;
  }
  return target;
}

const config = useRuntimeConfig();
const _routeRulesMatcher = toRouteMatcher(
  createRouter$1({ routes: config.nitro.routeRules })
);
const _caseInsensitiveMatcher = toRouteMatcher(
  createRouter$1({
    routes: createCaseInsensitiveRoutes(config.nitro.routeRules)
  })
);
function createCaseInsensitiveRoutes(routeRules = {}) {
  const routes = {};
  for (const [key, rules] of Object.entries(routeRules)) {
    const route = routes[key.toLowerCase()] ||= {};
    for (const rule of ["cache", "isr"]) {
      if (rules[rule] !== void 0 && route[rule] !== false) {
        route[rule] = rules[rule];
      }
    }
  }
  return routes;
}
function createRouteRulesHandler(ctx) {
  return eventHandler((event) => {
    const routeRules = getRouteRules$1(event);
    if (routeRules.headers) {
      setHeaders(event, routeRules.headers);
      if (Object.keys(routeRules.headers).some(
        (name) => name.toLowerCase() === "cache-control"
      )) {
        event.context._nitro.routeRulesCacheControl = getResponseHeader(
          event,
          "cache-control"
        );
      }
    }
    if (routeRules.redirect) {
      const target = resolveRedirectTarget(
        event.path,
        routeRules.redirect.to,
        routeRules.redirect._redirectStripBase
      );
      if (target === void 0) {
        throw createError$1({ statusCode: 400 });
      }
      return sendRedirect(event, target, routeRules.redirect.statusCode);
    }
    if (routeRules.proxy) {
      const target = resolveRuleTarget(
        event,
        routeRules.proxy.to,
        routeRules.proxy._proxyStripBase
      );
      return proxyRequest(event, target, {
        fetch: ctx.localFetch,
        ...routeRules.proxy
      });
    }
  });
}
function resolveRuleTarget(event, to, stripBase) {
  if (!to.endsWith("/**")) {
    if (event.path.includes("?")) {
      return withQuery(to, getQuery(event.path));
    }
    return to;
  }
  const targetBase = to.slice(0, -3);
  let targetPath = event.path;
  if (stripBase) {
    if (!isPathInScope(event.path.split("?")[0], stripBase)) {
      throw createError$1({ statusCode: 400 });
    }
    targetPath = withoutBase(targetPath, stripBase);
  } else if (targetPath.startsWith("//")) {
    targetPath = targetPath.replace(/^\/+/, "/");
  }
  const target = joinURL(targetBase, targetPath);
  if (!isTargetInScope(target, targetBase)) {
    throw createError$1({ statusCode: 400 });
  }
  return target;
}
function getRouteRulesPath(event) {
  event.context._nitro = event.context._nitro || {};
  if (event.context._nitro.routeRulesPath === void 0) {
    event.context._nitro.routeRulesPath = withoutBase(
      event.path.split("?")[0],
      useRuntimeConfig().app.baseURL
    );
  }
  return event.context._nitro.routeRulesPath;
}
function getRouteRules$1(event) {
  event.context._nitro = event.context._nitro || {};
  if (!event.context._nitro.routeRules) {
    event.context._nitro.routeRules = getRouteRulesForPath(
      getRouteRulesPath(event)
    );
  }
  return event.context._nitro.routeRules;
}
function getRouteCacheRule(event) {
  const cache = getRouteRules$1(event).cache;
  if (!cache || isRouteRuleDisabled(getRouteRulesPath(event), "cache")) {
    return void 0;
  }
  return cache;
}
function isRouteRuleDisabled(path, rule) {
  for (const reading of getPathReadings(path)) {
    if (reading === void 0 || getRouteRulesForPath(reading)[rule] === false || _getCaseInsensitiveRules(reading)[rule] === false) {
      return true;
    }
  }
  return false;
}
function _getCaseInsensitiveRules(path) {
  return defu(
    {},
    ..._caseInsensitiveMatcher.matchAll(path.toLowerCase()).reverse()
  );
}
function getRouteRulesForPath(path) {
  return defu({}, ..._routeRulesMatcher.matchAll(path).reverse());
}

function _captureError(error, type) {
  console.error(`[${type}]`, error);
  useNitroApp().captureError(error, { tags: [type] });
}
function trapUnhandledNodeErrors() {
  process.on(
    "unhandledRejection",
    (error) => _captureError(error, "unhandledRejection")
  );
  process.on(
    "uncaughtException",
    (error) => _captureError(error, "uncaughtException")
  );
}
function joinHeaders(value) {
  return Array.isArray(value) ? value.join(", ") : String(value);
}
function normalizeFetchResponse(response) {
  if (!response.headers.has("set-cookie")) {
    return response;
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: normalizeCookieHeaders(response.headers)
  });
}
function normalizeCookieHeader(header = "") {
  return splitCookiesString(joinHeaders(header));
}
function normalizeCookieHeaders(headers) {
  const outgoingHeaders = new Headers();
  for (const [name, header] of headers) {
    if (name === "set-cookie") {
      for (const cookie of normalizeCookieHeader(header)) {
        outgoingHeaders.append("set-cookie", cookie);
      }
    } else {
      outgoingHeaders.set(name, joinHeaders(header));
    }
  }
  return outgoingHeaders;
}

// src/runtime/utils/error.ts
/**
* Nitro internal functions extracted from https://github.com/nitrojs/nitro/blob/v2/src/runtime/internal/utils.ts
*/
function isJsonRequest(event) {
	if (hasReqHeader(event, "accept", "text/html")) return false;
	return hasReqHeader(event, "accept", "application/json") || hasReqHeader(event, "user-agent", "curl/") || hasReqHeader(event, "user-agent", "httpie/") || hasReqHeader(event, "sec-fetch-mode", "cors") || event.path.startsWith("/api/") || event.path.endsWith(".json");
}
function hasReqHeader(event, name, includes) {
	const value = getRequestHeader(event, name);
	return !!(value && typeof value === "string" && value.toLowerCase().includes(includes));
}

// src/runtime/utils/event.ts
const ENC_PIPE_RE = /%7C/g;
const ENC_BRACKET_OPEN_RE = /%5B/g;
const ENC_BRACKET_CLOSE_RE = /%5D/g;
const ENC_ENC_SLASH_RE = /%252F/gi;
const HASH_RE = /#/g;
const QUESTION_MARK_RE = /\?/g;
const DOT_SEGMENT_RE = /(?:^|\/)\.{1,2}(?:\/|$)/;
function encodeEventPath(path) {
	const queryIndex = path.indexOf("?");
	if (queryIndex === -1) return encodeVueRouterPath(path);
	return encodeVueRouterPath(path.slice(0, queryIndex)) + path.slice(queryIndex);
}
function encodeVueRouterPath(path) {
	return encodeURI(path).replace(ENC_PIPE_RE, "|").replace(ENC_BRACKET_OPEN_RE, "[").replace(ENC_BRACKET_CLOSE_RE, "]").replace(HASH_RE, "%23").replace(QUESTION_MARK_RE, "%3F").replace(ENC_ENC_SLASH_RE, "%2F");
}
/**
* The response headers of an h3 v1 event, in the shape the renderer writes them in.
*
* Backed by the node response rather than a copy of it, so a header the app sets through
* h3 and a header the renderer sets are the same header, and both are sent.
*/
var NodeResponseHeaders = class {
	res;
	constructor(res) {
		this.res = res;
	}
	get(name) {
		const value = this.res.getHeader(name);
		if (value === void 0) return null;
		return Array.isArray(value) ? value.join(", ") : String(value);
	}
	has(name) {
		return this.res.hasHeader(name);
	}
	set(name, value) {
		this.res.setHeader(name, value);
	}
	append(name, value) {
		const existing = this.res.getHeader(name);
		if (existing === void 0) {
			this.res.setHeader(name, value);
			return;
		}
		this.res.setHeader(name, Array.isArray(existing) ? [...existing, value] : [String(existing), value]);
	}
	delete(name) {
		this.res.removeHeader(name);
	}
	getSetCookie() {
		const value = this.res.getHeader("set-cookie");
		if (value === void 0) return [];
		return Array.isArray(value) ? value.map(String) : [String(value)];
	}
	*entries() {
		const headers = this.res.getHeaders();
		for (const name of Object.keys(headers).sort()) {
			const value = headers[name];
			if (value === void 0) continue;
			if (name === "set-cookie" && Array.isArray(value)) for (const entry of value) yield [name, entry];
			else yield [name, Array.isArray(value) ? value.join(", ") : String(value)];
		}
	}
	*keys() {
		for (const [name] of this.entries()) yield name;
	}
	*values() {
		for (const [, value] of this.entries()) yield value;
	}
	forEach(callback, thisArg) {
		for (const [name, value] of this.entries()) callback.call(thisArg, value, name, this);
	}
	[Symbol.iterator]() {
		return this.entries();
	}
};
const WEB_PROPERTIES = /* @__PURE__ */ new Set([
	"req",
	"res",
	"url",
	"~app"
]);
const PAYLOAD_METHODS = /* @__PURE__ */ new Set([
	"PATCH",
	"POST",
	"PUT",
	"DELETE"
]);
const BODY_READ_METHODS = /* @__PURE__ */ new Set([
	"arrayBuffer",
	"blob",
	"bytes",
	"formData",
	"json",
	"text"
]);
const RAW_BODY = Symbol.for("h3RawBody");
const requestBodies = /* @__PURE__ */ new WeakMap();
/**
* The request in the web-standard shape, with every read of its body served from the bytes
* h3 v1 caches on the node request.
*
* A body read here and a `readBody(event)` elsewhere in the same request therefore resolve
* to the same bytes whichever happens first, and reading the request twice - directly, from
* a clone, or as a stream - resolves the same bytes each time rather than the second read
* finding a stream the first has drained.
*/
function toWebRequest$1(event) {
	const existing = event.web?.request;
	if (existing) return existing;
	const method = event.method;
	const url = getRequestURL(event, { xForwardedProto: false });
	if (!PAYLOAD_METHODS.has(method)) return new Request(url, {
		method,
		headers: event.headers,
		signal: toRequestSignal(event)
	});
	const request = new Request(url, {
		method,
		headers: event.headers,
		body: getRequestBody(event).stream(),
		signal: toRequestSignal(event),
		duplex: "half"
	});
	const copy = () => getRequestBody(event).read().then((body) => new Response(body, { headers: request.headers }));
	const buffered = new Proxy(request, { get(target, property) {
		if (property === "bodyUsed") return false;
		if (property === "body") return getRequestBody(event).stream();
		if (property === "clone") return () => buffered;
		if (typeof property === "string" && BODY_READ_METHODS.has(property)) return () => copy().then((response) => response[property]());
		const value = Reflect.get(target, property, target);
		return typeof value === "function" ? value.bind(target) : value;
	} });
	return buffered;
}
/**
* Aborts when the client disconnects before the response is finished, the same moment an h3 v1
* handler would catch with `event.node.req.on('close')`.
*/
function toRequestSignal(event) {
	const controller = new AbortController();
	const res = event.node?.res;
	if (typeof res?.once === "function") res.once("close", () => {
		if (!res.writableFinished) controller.abort();
	});
	return controller.signal;
}
/**
* The body of the request, shared by every view of it and by h3's own body helpers.
*
* An unread node request is read incrementally, only as far as a read of the body has
* requested, and the chunks are kept so that later reads resolve the same bytes. A body h3
* has already read, or one the request carries in memory, is served from h3.
*/
function getRequestBody(event) {
	const req = event.node.req;
	let body = requestBodies.get(req);
	if (!body) {
		const hasBody = Number.parseInt(req.headers["content-length"] || "") || /\bchunked\b/i.test(String(req.headers["transfer-encoding"] ?? ""));
		const readByH3 = event._requestBody || req[RAW_BODY] || req.rawBody || req.body;
		body = hasBody && !readByH3 ? toIncrementalBody(req) : toRawBody(event);
		requestBodies.set(req, body);
	}
	return body;
}
function toRawBody(event) {
	const read = () => readRawBody(event, false).then((body) => body ? new Uint8Array(body) : /* @__PURE__ */ new Uint8Array());
	return {
		read,
		stream: () => new ReadableStream({ async pull(controller) {
			const body = await read();
			if (body.byteLength) controller.enqueue(body);
			controller.close();
		} }, { highWaterMark: 0 })
	};
}
function toIncrementalBody(req) {
	const chunks = [];
	let source;
	let done = false;
	let pending;
	const readChunk = () => pending ??= (source ??= req[Symbol.asyncIterator]()).next().then((result) => {
		if (result.done) done = true;
		else chunks.push(result.value);
	}).finally(() => {
		pending = void 0;
	});
	const readAll = async () => {
		while (!done) await readChunk();
		return Buffer.concat(chunks);
	};
	Object.defineProperty(req, RAW_BODY, {
		configurable: true,
		get: readAll
	});
	return {
		read: () => readAll().then((body) => new Uint8Array(body)),
		stream: () => {
			let index = 0;
			return new ReadableStream({ async pull(controller) {
				while (index >= chunks.length && !done) await readChunk();
				if (index < chunks.length) controller.enqueue(new Uint8Array(chunks[index++]));
				else controller.close();
			} }, { highWaterMark: 0 });
		}
	};
}
const portableEvents = /* @__PURE__ */ new WeakMap();
/**
* The event a `nuxt/server` handler is given, in the web-standard shape.
*
* Both shapes are served from one object: `req`, `res`, `url` and `~app` resolve to the web
* view, everything else to the h3 v1 event, so h3's own helpers work on it too (they read
* `event.node`, not its deprecated `req`/`res` aliases). Cached per event, with the web view
* built on first access. `resolveURL` replaces how `url` is derived from the event's path.
*/
function toPortableEvent(event, resolveURL) {
	const cached = portableEvents.get(event);
	if (cached) return cached;
	let web;
	const portable = new Proxy(event, {
		get(target, property) {
			if (property === "~portable") return true;
			return WEB_PROPERTIES.has(property) ? (web ??= toWebView(event, resolveURL))[property] : Reflect.get(target, property, target);
		},
		set(target, property, value) {
			if (property === "url") {
				(web ??= toWebView(event, resolveURL)).url = value;
				return true;
			}
			return Reflect.set(target, property, value, target);
		},
		has(target, property) {
			return WEB_PROPERTIES.has(property) || Reflect.has(target, property);
		}
	});
	portableEvents.set(event, portable);
	return portable;
}
/**
* The Nuxt context a request nitro made to itself was fetched with: `node-mock-http` carries
* it on the mock request rather than in the h3 event's own context. A request that arrives
* over the network has none, whoever sent it.
*/
function getFetchedRequestContext(event) {
	return event.node.req.__unenv__?.nuxt;
}
/**
* The event the SSR renderer reads, which reaches the h3 v1 event itself through `~app`.
* Of the Nuxt context a request nitro made to itself was fetched with, only the error render
* flag carries over.
*
* Paths with `.` or `..` segments 404, as `url` would resolve them to a page other than the
* one `event.path` names.
*/
function toRequestEvent(event) {
	const queryIndex = event.path.indexOf("?");
	if (DOT_SEGMENT_RE.test(queryIndex === -1 ? event.path : event.path.slice(0, queryIndex))) throw createError$1({
		statusCode: 404,
		statusMessage: "Page Not Found"
	});
	const requestEvent = toWebView(event);
	if (getFetchedRequestContext(event)?.["~rendering-error"]) event.context.nuxt = {
		"~rendering-error": true,
		...event.context.nuxt
	};
	return requestEvent;
}
function resolveEventURL(event) {
	const url = new URL(`${getRequestProtocol(event, { xForwardedProto: false })}://${getRequestHost(event)}`);
	const path = encodeEventPath(event.path);
	const queryIndex = path.indexOf("?");
	url.pathname = queryIndex === -1 ? path : path.slice(0, queryIndex);
	url.search = queryIndex === -1 ? "" : path.slice(queryIndex);
	url.hash = "";
	return url;
}
/**
* Describe an h3 v1 event in the web-standard shape, rather than adapting it in place:
* `event.req` and `event.res` already name the node request and response, and that is the
* shape `useRequestEvent()` and the render hooks must keep seeing.
*
* Everything is resolved on access, and the response is backed by the node response rather
* than a copy of it, so a header the application sets through h3 and a header the renderer
* sets are the same header.
*/
function toWebView(event, resolveURL = () => resolveEventURL(event)) {
	const node = event.node;
	let request;
	let url;
	const res = {
		get status() {
			return node.res.statusCode;
		},
		set status(status) {
			node.res.statusCode = status;
		},
		get statusText() {
			return node.res.statusMessage;
		},
		set statusText(statusText) {
			node.res.statusMessage = statusText;
		},
		headers: new NodeResponseHeaders(node.res)
	};
	const requestEvent = {
		context: event.context,
		res,
		get req() {
			return request ??= toWebRequest$1(event);
		},
		get url() {
			return url ??= resolveURL();
		},
		set url(value) {
			url = value;
			event._path = node.req.url = value.pathname + value.search;
		}
	};
	requestEvent["~app"] = event;
	return requestEvent;
}

const headSymbol = "usehead";
function installHead(app, head) {
  app.config.globalProperties.$unhead = app.config.globalProperties.$head = head;
  app.provide(headSymbol, head);
}
// @__NO_SIDE_EFFECTS__
function vueInstall(head) {
  return (app) => installHead(app, head);
}

const VueResolver = /* @__PURE__ */ Object.assign(
  // unref reads a ref and returns anything else as it is, functions included;
  // Vue refs are always non-null objects, so skip unref for primitives and functions
  (_, value) => typeof value === "object" && value !== null ? unref(value) : value,
  // identity for plain non-reactive values, so SSR init entries keep
  // their precomputed fast path (see unhead/server createHead)
  { _static: true }
);

// @__NO_SIDE_EFFECTS__
function createHead(options = {}) {
  const head = createHead$1({
    ...options,
    propResolvers: [VueResolver]
  });
  head.install = vueInstall(head);
  return head;
}

const legacyPlugins = [DeprecationsPlugin, PromisesPlugin, TemplateParamsPlugin, AliasSortingPlugin];

const unheadOptions = {
  disableDefaults: true,
  plugins: legacyPlugins,
};

const renderSSRHeadOptions = {"omitLineBreaks":true};
const appComponentHead = [];

const NUXT_PRERENDER_NO_SSR_ROUTES = ["/index.html","/200.html","/404.html"];
const NUXT_NO_SCRIPTS_PATTERNS = [];
const NUXT_PAGE_PATTERNS = ["/crm/bloggers/gifts","/crm/bloggers/legal-entities","/crm/bloggers/overview","/crm/bloggers/participants","/crm/bloggers/payouts","/crm/bloggers/registrations","/crm/bloggers/rewards","/crm/bloggers/settings","/crm/loyalty/members","/crm/loyalty/settings","/crm/marketplaces/integrations","/crm/marketplaces/orders","/crm/marketplaces/overview","/crm/partners/documents","/crm/referrals/participants","/crm/referrals/rewards","/crm/referrals/settings","/crm/reports/customers","/crm/reports/overview","/crm/reports/sales","/crm/settings/access","/crm/settings/accounts","/crm/settings/audit","/crm/settings/bot-commands","/crm/settings/departments","/crm/settings/integrations","/crm/settings/logs","/crm/settings/overview","/crm/settings/salon-subscription","/crm/settings/staff","/crm/settings/trash","/crm/support/knowledge","/crm/support/overview","/crm/support/queues","/crm/support/tickets","/courses/my/:id","/admin-workspace/appearance","/admin-workspace/bloggers-overview","/admin-workspace/bloggers-participants","/admin-workspace/bloggers-payouts","/admin-workspace/bloggers-registrations","/admin-workspace/bloggers-rewards","/admin-workspace/bloggers-settings","/admin-workspace/catalog-menu","/admin-workspace/categories","/admin-workspace/contact-messages","/admin-workspace/customers","/admin-workspace/dashboard","/admin-workspace/gift-cards","/admin-workspace/loyalty","/admin-workspace/loyalty-members","/admin-workspace/loyalty-settings","/admin-workspace/orders","/admin-workspace/pages","/admin-workspace/partner-legal-entities","/admin-workspace/product-badges","/admin-workspace/products","/admin-workspace/promotions","/admin-workspace/referral-participants","/admin-workspace/referral-rewards","/admin-workspace/referral-settings","/admin-workspace/site-content","/auth/callback","/club/referrals","/courses/my","/crm-marketplaces/integrations","/crm-marketplaces/orders","/crm-marketplaces/overview","/crm/b2b-orders","/crm/buyers","/crm/chat","/crm/content-plan","/crm/course-live","/crm/course-settings","/crm/course-students","/crm/courses","/crm/customers","/crm/deals","/crm/files","/crm/fulfillment","/crm/gift-cards","/crm/inventory","/crm/login","/crm/meetings","/crm/messages","/crm/orders","/crm/organizations","/crm/payment-calendar","/crm/promotions","/crm/studio-rewards","/crm/tasks","/crm/work-schedule","/crm/work-time","/helpdesk/knowledge","/helpdesk/overview","/helpdesk/queues","/helpdesk/tickets","/leadership/customers","/leadership/overview","/leadership/sales","/system-settings/access","/system-settings/accounts","/system-settings/audit","/system-settings/bot-commands","/system-settings/integrations","/system-settings/logs","/system-settings/overview","/system-settings/salon-subscription","/system-settings/staff","/system-settings/trash","/booking-manage/:organizationId","/booking/:organizationId","/courses/:id","/orders/:orderNumber","/r/:code","/account","/admin","/admin-workspace","/b2b","/b2b-invite","/b2b-login","/bloggers","/booking","/business-registration","/cart","/catalog","/catalog/*","/courses","/crm","/crm-marketplaces","/favorites","/helpdesk","/leadership","/login","/media-library","/meeting-guest","/password-reset","/studio","/system-settings","/workspace","/workspace-login","/:page","/","/marketplaces"];
const NUXT_SSR_STREAMING = false;
const appHead = {"meta":[{"charset":"utf-8"},{"name":"description","content":"Профессиональные материалы SARKISIAN для мастеров маникюра"},{"name":"viewport","content":"width=device-width, initial-scale=1, viewport-fit=cover"}],"link":[],"style":[{"key":"workspace-layer-order","tagPriority":"critical","innerHTML":"@layer crm-refinements, crm-liquid-glass, crm-workspace, heading-typography, business-theme, crm-theme, crm-elements, crm-shell, workspace-dialog-fields, workspace-banner-layout, workspace-layout, workspace-typography, workspace-shared, workspace-partner-controls;"}],"script":[],"noscript":[],"title":"SARKISIAN — материалы для мастеров"};
const appRootTag = "div";
const appRootAttrs = {"id":"__nuxt"};
const appTeleportTag = "div";
const appTeleportAttrs = {"id":"teleports"};
const appSpaLoaderTag = "div";
const appSpaLoaderAttrs = {"id":"__nuxt-loader"};
const appId = "nuxt-app";

// src/runtime/handlers/error.ts
var error_default = async function errorhandler(error, event, { defaultHandler }) {
	if (event.handled) return;
	const isRenderingError = !!(event.context.nuxt?.["~rendering-error"] || getFetchedRequestContext(event)?.["~rendering-error"]);
	let errorCause;
	if (isJsonRequest(event)) {
		return;
	}
	const defaultRes = await defaultHandler(error, event, {
		json: true,
		silent: false
	});
	if ((error.status || error.statusCode || 500) === 404 && defaultRes.status === 302) {
		setResponseHeaders(event, defaultRes.headers);
		appendVary(event, "accept, sec-fetch-mode");
		setResponseStatus(event, defaultRes.status, defaultRes.statusText);
		return send(event, JSON.stringify(defaultRes.body, null, 2));
	}
	const errorObject = defaultRes.body;
	const url = new URL(errorObject.url);
	errorObject.url = withoutBase(url.pathname, useRuntimeConfig(event).app.baseURL) + url.search + url.hash;
	errorObject.message = error.unhandled ? errorObject.message || "Server Error" : error.message || errorObject.message || "Server Error";
	if (!error.unhandled) errorObject.data ||= error.data;
	errorObject.statusText ||= error.statusText || error.statusMessage;
	delete defaultRes.headers["content-type"];
	delete defaultRes.headers["content-security-policy"];
	setResponseHeaders(event, defaultRes.headers);
	appendVary(event, "accept, sec-fetch-mode");
	if (!isRenderingError) event.context.nuxt = {
		...event.context.nuxt,
		"~rendering-error": true
	};
	const res = isRenderingError ? null : await useNitroApp().localFetch(withQuery(joinURL(useRuntimeConfig(event).app.baseURL, "/__nuxt_error"), {
		...errorObject,
		...errorCause !== void 0
	}), {
		headers: event.headers,
		redirect: "manual",
		context: { nuxt: { "~rendering-error": true } }
	}).catch(() => null);
	if (event.handled) return;
	if (!res) {
		setResponseHeader(event, "Content-Type", "text/html;charset=UTF-8");
		const { template } = await import('./error-template.mjs');
		return send(event, template(errorObject));
	}
	let html = await res.text();
	for (const [header, value] of res.headers.entries()) {
		if (header === ERROR_PAGE_HEADER) continue;
		if (header === "set-cookie" || header === "x-nitro-prerender") {
			appendResponseHeader(event, header, value);
			continue;
		}
		setResponseHeader(event, header, value);
	}
	setResponseStatus(event, res.status && res.status !== 200 ? res.status : defaultRes.status, res.statusText || defaultRes.statusText);
	return send(event, html);
};
/** Set when the app's own error page could not render. */
const ERROR_PAGE_HEADER = "x-nuxt-error-page";
/**
* Add `value`'s tokens to the response `vary` header, keeping any already
* present. `*` absorbs everything else, since it means the response varies on
* all headers.
*/
function appendVary(event, value) {
	const incoming = parseVary(value);
	if (!incoming.length) return;
	const existing = parseVary(getResponseHeader(event, "vary"));
	if (existing.includes("*")) return;
	if (incoming.includes("*")) {
		setResponseHeader(event, "vary", "*");
		return;
	}
	const merged = existing.slice();
	for (const token of incoming) if (!merged.includes(token)) merged.push(token);
	setResponseHeader(event, "vary", merged.join(", "));
}
function parseVary(value) {
	return (Array.isArray(value) ? value : typeof value === "string" ? value.split(",") : []).map((token) => token.trim().toLowerCase()).filter(Boolean);
}

function defineNitroErrorHandler(handler) {
  return handler;
}
function shouldDisableErrorCache(event, statusCode) {
  if (statusCode === 404) {
    return true;
  }
  const cacheControl = getResponseHeader(event, "cache-control");
  return !cacheControl || cacheControl === event.context._nitro?.routeRulesCacheControl;
}

const errorHandler$1 = defineNitroErrorHandler(
  function defaultNitroErrorHandler(error, event) {
    const res = defaultHandler(error, event);
    setResponseHeaders(event, res.headers);
    setResponseStatus(event, res.status, res.statusText);
    return send(event, JSON.stringify(res.body, null, 2));
  }
);
function defaultHandler(error, event, opts) {
  const isSensitive = error.unhandled || error.fatal;
  const statusCode = error.statusCode || 500;
  const statusMessage = error.statusMessage || "Server Error";
  const url = getRequestURL(event, { xForwardedHost: true, xForwardedProto: true });
  if (statusCode === 404) {
    const baseURL = "/";
    if (/^\/[^/]/.test(baseURL) && !url.pathname.startsWith(baseURL)) {
      const redirectTo = `${baseURL}${url.pathname.slice(1)}${url.search}`;
      return {
        status: 302,
        statusText: "Found",
        headers: { location: redirectTo },
        body: `Redirecting...`
      };
    }
  }
  if (isSensitive && !opts?.silent) {
    const tags = [error.unhandled && "[unhandled]", error.fatal && "[fatal]"].filter(Boolean).join(" ");
    console.error(`[request error] ${tags} [${event.method}] ${url}
`, error);
  }
  const headers = {
    "content-type": "application/json",
    // Prevent browser from guessing the MIME types of resources.
    "x-content-type-options": "nosniff",
    // Prevent error page from being embedded in an iframe
    "x-frame-options": "DENY",
    // Prevent browsers from sending the Referer header
    "referrer-policy": "no-referrer",
    // Disable the execution of any js
    "content-security-policy": "script-src 'none'; frame-ancestors 'none';"
  };
  setResponseStatus(event, statusCode, statusMessage);
  if (shouldDisableErrorCache(event, statusCode)) {
    headers["cache-control"] = "no-cache";
  }
  const body = {
    error: true,
    url: url.href,
    statusCode,
    statusMessage,
    message: isSensitive ? "Server Error" : error.message,
    data: isSensitive ? void 0 : error.data
  };
  return {
    status: statusCode,
    statusText: statusMessage,
    headers,
    body
  };
}

const errorHandlers = [error_default, errorHandler$1];

async function errorHandler(error, event) {
  for (const handler of errorHandlers) {
    try {
      await handler(error, event, { defaultHandler });
      if (event.handled) {
        return; // Response handled
      }
    } catch(error) {
      // Handler itself thrown, log and continue
      console.error(error);
    }
  }
  // H3 will handle fallback
}

const decodeRoutePath = function decodeRoutePath$1(path) {
	if (!path.includes("%")) return path;
	const queryIndex = path.indexOf("?");
	const pathname = queryIndex === -1 ? path : path.slice(0, queryIndex);
	try {
		return queryIndex === -1 ? decodeURI(pathname) : decodeURI(pathname) + path.slice(queryIndex);
	} catch {
		return path;
	}
};
const resolveRoutePathDotSegments = function resolveRoutePathDotSegments(path) {
	const queryIndex = path.indexOf("?");
	const pathname = queryIndex === -1 ? path : path.slice(0, queryIndex);
	if (!/(?:^|\/)(?:\.|%2e)/i.test(pathname)) return path;
	const input = pathname.split("/");
	const output = [];
	const root = pathname.startsWith("/") ? 1 : 0;
	for (const [i, segment] of input.entries()) {
		const dots = /^(?:\.|%2e)(\.|%2e)?$/i.exec(segment);
		if (!dots) {
			output.push(segment);
			continue;
		}
		if (dots[1] && output.length > root) output.pop();
		if (i === input.length - 1) output.push("");
	}
	const resolved = output.join("/");
	return queryIndex === -1 ? resolved : resolved + path.slice(queryIndex);
};
const foldRouteCase = function foldRouteCase$1(path) {
	return path.replace(/[A-Z]+|[^\0-\x7F]/g, (char) => {
		if (char.charCodeAt(0) < 128) return char.toLowerCase();
		const upper = char.toUpperCase();
		if (upper.length !== 1 || upper.charCodeAt(0) < 128) return char;
		const lower = upper.toLowerCase();
		return lower.length === 1 && lower.toUpperCase() === upper ? lower : upper;
	});
};
const matchAllRouteRules = function matchAllRouteRules$1(match, path) {
	const matches = match(path);
	if (typeof path !== "string") return matches;
	const collapse = (reading) => reading.replace(/^[^?]*/, (pathname) => pathname.replace(/\/{2,}/g, "/"));
	const split = path.replace(/^[^?]*/, (pathname) => pathname.replace(/%2f/gi, "/"));
	for (const reading of /* @__PURE__ */ new Set([
		collapse(path),
		split,
		collapse(split)
	])) {
		if (reading === path) continue;
		for (const rules of match(reading)) if (!matches.includes(rules)) matches.push(rules);
	}
	return matches;
};
const normalizePath = (path, fold) => {
  if (typeof path !== 'string') { return path }
  const decoded = decodeRoutePath(resolveRoutePathDotSegments(path));
  return fold ? foldRouteCase(decoded) : decoded
};
const normalizeRouteRulePath = path => normalizePath(path, true);

// src/runtime/utils/route-rules.ts
let matcher;
function getMatcher() {
	if (!matcher) {
		const routes = {};
		for (const [route, rules] of Object.entries(useRuntimeConfig().nitro?.routeRules || {})) routes[normalizeRouteRulePath(route)] = rules;
		matcher = toRouteMatcher(createRouter$1({ routes }));
	}
	return matcher;
}
/**
* Resolve the route rules for a path without the base URL. Keys and path are decoded,
* and case-folded unless routing is `sensitive`.
*/
function matchRouteRules(path) {
	return defu({}, ...matchAllRouteRules((path) => getMatcher().matchAll(normalizeRouteRulePath(path)), path).reverse());
}
const STRIP_BASE_KEYS = {
	redirect: "_redirectStripBase",
	proxy: "_proxyStripBase"
};
function withRequestStripBases(rules, path, baseURL) {
	for (const [name, key] of Object.entries(STRIP_BASE_KEYS)) {
		const options = rules[name];
		const stripBase = options?.[key];
		if (typeof stripBase !== "string") continue;
		const base = baseURL.replace(/\/$/, "") + stripBase;
		const rest = base.split("/").slice(1).reduce((remaining) => remaining.replace(/^(?:\/|%2f)+(?:(?!%2f)[^/])*/i, ""), path);
		const prefix = path.slice(0, path.length - rest.length);
		if (prefix !== stripBase && normalizeRouteRulePath(prefix.replace(/%2f/gi, "/").replace(/\/{2,}/g, "/")) === normalizeRouteRulePath(base)) rules[name] = {
			...options,
			[key]: prefix
		};
	}
	return rules;
}
/**
* Resolve the route rules for a request, as {@link matchRouteRules} does for its path. The
* strip base of a wildcard `redirect` or `proxy` rule is taken from the request path.
*/
function resolveRequestRouteRules(event) {
	const path = event.path.split("?")[0];
	const baseURL = useRuntimeConfig().app.baseURL;
	return withRequestStripBases(matchRouteRules(withoutBase(path, baseURL)), path, baseURL);
}
/** The route rules for a request, reusing those already resolved for it. */
function getRouteRules(event) {
	const context = event.context._nitro ||= {};
	return context.routeRules ||= resolveRequestRouteRules(event);
}

// src/runtime/plugins/route-rules.ts
var route_rules_default = (nitroApp) => {
	nitroApp.hooks.hook("request", (event) => {
		event.context._nitro ||= {};
		event.context._nitro.routeRules = resolveRequestRouteRules(event);
	});
};

const plugins = [
  route_rules_default
];

const assets = {
  "/sarkisian-logo.png": {
    "type": "image/png",
    "etag": "\"350b-wism8hPJ4Pt7lHK0PYe3iv7cGFI\"",
    "mtime": "2026-09-29T14:45:55.877Z",
    "size": 13579,
    "path": "../public/sarkisian-logo.png"
  },
  "/blogger-platforms/instagram.svg": {
    "type": "image/svg+xml",
    "etag": "\"835-WMmA4IXVSEpjOX1lv8UNn9Jmt8s\"",
    "mtime": "2026-12-29T07:34:16.344Z",
    "size": 2101,
    "path": "../public/blogger-platforms/instagram.svg"
  },
  "/blogger-platforms/telegram.svg": {
    "type": "image/svg+xml",
    "etag": "\"2e6-AnwhvypDeZB+7Aiuo0JsN1SOnNY\"",
    "mtime": "2026-12-29T07:34:17.369Z",
    "size": 742,
    "path": "../public/blogger-platforms/telegram.svg"
  },
  "/blogger-platforms/max.png": {
    "type": "image/png",
    "etag": "\"13580-pDytMbpdYvR7Te1iH9iPGfmeeyo\"",
    "mtime": "2026-12-29T07:34:18.704Z",
    "size": 79232,
    "path": "../public/blogger-platforms/max.png"
  },
  "/blogger-platforms/vk.svg": {
    "type": "image/svg+xml",
    "etag": "\"4fe-zxxPkZ4GmsxmthF1OrFl77UYK5c\"",
    "mtime": "2026-12-29T07:34:17.868Z",
    "size": 1278,
    "path": "../public/blogger-platforms/vk.svg"
  },
  "/blogger-platforms/youtube.svg": {
    "type": "image/svg+xml",
    "etag": "\"1cb-gnP4h/Zzv6hrMQwg6sIB1AAWqts\"",
    "mtime": "2026-12-29T07:34:16.838Z",
    "size": 459,
    "path": "../public/blogger-platforms/youtube.svg"
  },
  "/crm/manifest.webmanifest": {
    "type": "application/manifest+json",
    "etag": "\"396-KLu1dXgnSmJ7UtHr8vsNgyapbu8\"",
    "mtime": "2026-10-08T07:25:57.801Z",
    "size": 918,
    "path": "../public/crm/manifest.webmanifest"
  },
  "/crm/sw.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"7eb-6LEcpHnehQDGnW2OnH4/gyrVM9Y\"",
    "mtime": "2026-10-08T07:25:57.800Z",
    "size": 2027,
    "path": "../public/crm/sw.js"
  },
  "/fonts/montserrat-cyrillic.woff2": {
    "type": "font/woff2",
    "etag": "\"5d14-UgzTmxtbskny91h1BfDjcRvlLJA\"",
    "mtime": "2026-09-29T14:45:55.876Z",
    "size": 23828,
    "path": "../public/fonts/montserrat-cyrillic.woff2"
  },
  "/fonts/montserrat-cyrillic-ext.woff2": {
    "type": "font/woff2",
    "etag": "\"6700-nxDSlI0X7XSGY9Gs+xAPqc7I6S4\"",
    "mtime": "2026-09-29T14:45:55.876Z",
    "size": 26368,
    "path": "../public/fonts/montserrat-cyrillic-ext.woff2"
  },
  "/fonts/montserrat-latin.woff2": {
    "type": "font/woff2",
    "etag": "\"9444-pexUkgtYnr4q87w7t3VKR222ir8\"",
    "mtime": "2026-09-29T14:45:55.877Z",
    "size": 37956,
    "path": "../public/fonts/montserrat-latin.woff2"
  },
  "/fonts/montserrat-latin-ext.woff2": {
    "type": "font/woff2",
    "etag": "\"11420-pjeXweHBNwgrelj27ljMuGQKxR4\"",
    "mtime": "2026-09-29T14:45:55.876Z",
    "size": 70688,
    "path": "../public/fonts/montserrat-latin-ext.woff2"
  },
  "/fonts/Montserrat-OFL.txt": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"118c-ar2H99fD43MfmCw29pAOQFUQpeY\"",
    "mtime": "2026-09-29T14:45:55.873Z",
    "size": 4492,
    "path": "../public/fonts/Montserrat-OFL.txt"
  },
  "/storefront/brand-strip.jpg": {
    "type": "image/jpeg",
    "etag": "\"6836-GG5c0zaK8efk6mkxqarI55cplW8\"",
    "mtime": "2026-09-29T14:45:55.877Z",
    "size": 26678,
    "path": "../public/storefront/brand-strip.jpg"
  },
  "/storefront/sarkisian-logo-original.png": {
    "type": "image/png",
    "etag": "\"e99c-7YUHuNOlcPfKupp9t5DxgZHB5h4\"",
    "mtime": "2026-09-29T14:45:55.890Z",
    "size": 59804,
    "path": "../public/storefront/sarkisian-logo-original.png"
  },
  "/storefront/svetlana-creator-youtube.jpg": {
    "type": "image/jpeg",
    "etag": "\"fdd6-kyzKjDgwdfLa0Q48hwKxOgmDkrk\"",
    "mtime": "2026-09-29T14:45:55.895Z",
    "size": 64982,
    "path": "../public/storefront/svetlana-creator-youtube.jpg"
  },
  "/studio-assets/gel-mousse.jpg": {
    "type": "image/jpeg",
    "etag": "\"18d5c-wYIemwidjw/yOpNwkwDyPSx6DXM\"",
    "mtime": "2026-09-29T14:45:55.888Z",
    "size": 101724,
    "path": "../public/studio-assets/gel-mousse.jpg"
  },
  "/studio-assets/logo.png": {
    "type": "image/png",
    "etag": "\"350b-wism8hPJ4Pt7lHK0PYe3iv7cGFI\"",
    "mtime": "2026-09-29T14:45:55.877Z",
    "size": 13579,
    "path": "../public/studio-assets/logo.png"
  },
  "/studio-assets/montserrat-cyrillic.woff2": {
    "type": "font/woff2",
    "etag": "\"5d14-UgzTmxtbskny91h1BfDjcRvlLJA\"",
    "mtime": "2026-09-29T14:45:55.876Z",
    "size": 23828,
    "path": "../public/studio-assets/montserrat-cyrillic.woff2"
  },
  "/studio-assets/montserrat-latin.woff2": {
    "type": "font/woff2",
    "etag": "\"9444-pexUkgtYnr4q87w7t3VKR222ir8\"",
    "mtime": "2026-09-29T14:45:55.877Z",
    "size": 37956,
    "path": "../public/studio-assets/montserrat-latin.woff2"
  },
  "/studio-assets/Montserrat-OFL.txt": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"118c-ar2H99fD43MfmCw29pAOQFUQpeY\"",
    "mtime": "2026-09-29T14:45:55.873Z",
    "size": 4492,
    "path": "../public/studio-assets/Montserrat-OFL.txt"
  },
  "/_nuxt/0yEc4R7-.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"176-RYcQBxcnU704r5JydWrUM2GZj2A\"",
    "mtime": "2026-12-29T12:39:45.112Z",
    "size": 374,
    "path": "../public/_nuxt/0yEc4R7-.js"
  },
  "/_nuxt/3mk7Gewt.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"15f-Dv1aRq/rw6YD91O1nqjT7/A2T6c\"",
    "mtime": "2026-12-29T12:39:45.113Z",
    "size": 351,
    "path": "../public/_nuxt/3mk7Gewt.js"
  },
  "/_nuxt/4RcGOcEQ.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"10d-FtPTaRl3IJiNSzCXvg8R56gYjLg\"",
    "mtime": "2026-12-29T12:39:45.113Z",
    "size": 269,
    "path": "../public/_nuxt/4RcGOcEQ.js"
  },
  "/_nuxt/4BcEuSU3.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"165-ee+SyppFccVqzxb9Jvc0Us2e148\"",
    "mtime": "2026-12-29T12:39:45.113Z",
    "size": 357,
    "path": "../public/_nuxt/4BcEuSU3.js"
  },
  "/_nuxt/4xM7dIuH.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"897c-YcaQEHns5BPolRfkDyOsEO53d6w\"",
    "mtime": "2026-12-29T12:39:45.113Z",
    "size": 35196,
    "path": "../public/_nuxt/4xM7dIuH.js"
  },
  "/_nuxt/54ULHyot.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"13f0-SInvdMm8g0wgzDEm8Fr/TM55zMw\"",
    "mtime": "2026-12-29T12:39:45.114Z",
    "size": 5104,
    "path": "../public/_nuxt/54ULHyot.js"
  },
  "/_nuxt/9WXiGhPz.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"115-Df4fFFG4z+RJ1NXgCx7nZCzQS7c\"",
    "mtime": "2026-12-29T12:39:45.114Z",
    "size": 277,
    "path": "../public/_nuxt/9WXiGhPz.js"
  },
  "/_nuxt/9keWGdsa.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"116-ZlrJ5ElFliBuR1+N4HhuDIUCPjI\"",
    "mtime": "2026-12-29T12:39:45.114Z",
    "size": 278,
    "path": "../public/_nuxt/9keWGdsa.js"
  },
  "/_nuxt/AAndMp7w.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"18b-iAdPSgBVqw9JgYhBdqrKVyyQnF4\"",
    "mtime": "2026-12-29T12:39:45.115Z",
    "size": 395,
    "path": "../public/_nuxt/AAndMp7w.js"
  },
  "/_nuxt/AdEA9JX8.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"136-Kt6RC3SBo39Pj7LLg1fDiS6SSgY\"",
    "mtime": "2026-12-29T12:39:45.115Z",
    "size": 310,
    "path": "../public/_nuxt/AdEA9JX8.js"
  },
  "/_nuxt/alA4hEsE.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"d8-UdFM8bNAA0BYGvQbw4iKd3DJByw\"",
    "mtime": "2026-12-29T12:39:45.154Z",
    "size": 216,
    "path": "../public/_nuxt/alA4hEsE.js"
  },
  "/_nuxt/AouKKvLV.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"83b0-gsmJup3F232WwSBYXkkHAUvyLW0\"",
    "mtime": "2026-12-29T12:39:45.115Z",
    "size": 33712,
    "path": "../public/_nuxt/AouKKvLV.js"
  },
  "/_nuxt/B02bNQPD.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"132dc-1kpscPiqCXBv5IfhipclejuM6cg\"",
    "mtime": "2026-12-29T12:39:45.115Z",
    "size": 78556,
    "path": "../public/_nuxt/B02bNQPD.js"
  },
  "/_nuxt/B1RJIWLb.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"114-tFXAfL5teOLyjOztBD6LwIcCotw\"",
    "mtime": "2026-12-29T12:39:45.115Z",
    "size": 276,
    "path": "../public/_nuxt/B1RJIWLb.js"
  },
  "/_nuxt/B0bwMto6.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"116-r7PjaIqjc7RVM0ggAKW4OfGPEqw\"",
    "mtime": "2026-12-29T12:39:45.115Z",
    "size": 278,
    "path": "../public/_nuxt/B0bwMto6.js"
  },
  "/_nuxt/B742rlGL.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"11e-b8Q5cqfreLepxKT/1y8M0Cw3oNY\"",
    "mtime": "2026-12-29T12:39:45.116Z",
    "size": 286,
    "path": "../public/_nuxt/B742rlGL.js"
  },
  "/_nuxt/B3vlpqVy.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"76f3e-lvPMDHaJdZugfe/2ksTxPx7em9s\"",
    "mtime": "2026-12-29T12:39:45.116Z",
    "size": 487230,
    "path": "../public/_nuxt/B3vlpqVy.js"
  },
  "/_nuxt/B7TLU5zP.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"11e-gOXua8qYk7sgTa4opacTh5PKZPM\"",
    "mtime": "2026-12-29T12:39:45.117Z",
    "size": 286,
    "path": "../public/_nuxt/B7TLU5zP.js"
  },
  "/_nuxt/B7YKNs74.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"d2-jNZLx1frKvTjyqsVXOi0npSAnxg\"",
    "mtime": "2026-12-29T12:39:45.117Z",
    "size": 210,
    "path": "../public/_nuxt/B7YKNs74.js"
  },
  "/_nuxt/B8j0L2yj.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"11a-XGiWk2mNX5mgasdwQrONt0Pgjy0\"",
    "mtime": "2026-12-29T12:39:45.117Z",
    "size": 282,
    "path": "../public/_nuxt/B8j0L2yj.js"
  },
  "/_nuxt/B9on8V1t.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"12c8d-q4zOtR0dULuqHdK2rBs22kGvHuw\"",
    "mtime": "2026-12-29T12:39:45.117Z",
    "size": 76941,
    "path": "../public/_nuxt/B9on8V1t.js"
  },
  "/_nuxt/BaC9IrOe.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"174-f9Jtmrm65dGp0eQxc9ha74mXXT0\"",
    "mtime": "2026-12-29T12:39:45.123Z",
    "size": 372,
    "path": "../public/_nuxt/BaC9IrOe.js"
  },
  "/_nuxt/BAuryVYH.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"8b2f-Zr3D9IDtAmjdtTneQJzibEM+iJg\"",
    "mtime": "2026-12-29T12:39:45.117Z",
    "size": 35631,
    "path": "../public/_nuxt/BAuryVYH.js"
  },
  "/_nuxt/BCifU9bX.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"116-lPTVEdzKOVZvMrJ6yqIUeNZvE28\"",
    "mtime": "2026-12-29T12:39:45.117Z",
    "size": 278,
    "path": "../public/_nuxt/BCifU9bX.js"
  },
  "/_nuxt/Bc0VfcN7.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"7329-iE1bOCxR8n8xYliQqD3qAbCDvQo\"",
    "mtime": "2026-12-29T12:39:45.123Z",
    "size": 29481,
    "path": "../public/_nuxt/Bc0VfcN7.js"
  },
  "/_nuxt/BcRFO0mh.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"1022-JfDxIVlSLOhr2U2mCdlCXX3BIJA\"",
    "mtime": "2026-12-29T12:39:45.124Z",
    "size": 4130,
    "path": "../public/_nuxt/BcRFO0mh.js"
  },
  "/_nuxt/BCs_yr42.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"12b-RRC7nEWCgdNkdnwfRvjHfErzsjs\"",
    "mtime": "2026-12-29T12:39:45.117Z",
    "size": 299,
    "path": "../public/_nuxt/BCs_yr42.js"
  },
  "/_nuxt/BDC1vFjZ.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"42a-lwY0wQzRuCsONnRPDQD83kNeu8c\"",
    "mtime": "2026-12-29T12:39:45.118Z",
    "size": 1066,
    "path": "../public/_nuxt/BDC1vFjZ.js"
  },
  "/_nuxt/BDXHXQ6T.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"20a-7+1POvbl9ZPXVGDscVv1mtJtOyw\"",
    "mtime": "2026-12-29T12:39:45.118Z",
    "size": 522,
    "path": "../public/_nuxt/BDXHXQ6T.js"
  },
  "/_nuxt/BEowhrvA.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"a3-dBoZ+HbRZ1+RlUrl69/9OuyxFjw\"",
    "mtime": "2026-12-29T12:39:45.118Z",
    "size": 163,
    "path": "../public/_nuxt/BEowhrvA.js"
  },
  "/_nuxt/BeVYPQO4.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"c237-FE97btBJeSw5QI34vLiNE2W6J4s\"",
    "mtime": "2026-12-29T12:39:45.124Z",
    "size": 49719,
    "path": "../public/_nuxt/BeVYPQO4.js"
  },
  "/_nuxt/BF2dShIx.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"d2-jNZLx1frKvTjyqsVXOi0npSAnxg\"",
    "mtime": "2026-12-29T12:39:45.118Z",
    "size": 210,
    "path": "../public/_nuxt/BF2dShIx.js"
  },
  "/storefront/hero.jpg": {
    "type": "image/jpeg",
    "etag": "\"d4ee1-pzYKVZfeOQrB7DuCGPnYY8Uiwz0\"",
    "mtime": "2026-09-29T14:45:55.884Z",
    "size": 872161,
    "path": "../public/storefront/hero.jpg"
  },
  "/_nuxt/BFt_1jwF.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"d4-bGQhSEVMCEqAwC0P6/EX+c7YefA\"",
    "mtime": "2026-12-29T12:39:45.118Z",
    "size": 212,
    "path": "../public/_nuxt/BFt_1jwF.js"
  },
  "/_nuxt/Bf-bqCS-.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"b13c-8pUHVlHNsJ31yrSZLp+vAv/s+qQ\"",
    "mtime": "2026-12-29T12:39:45.124Z",
    "size": 45372,
    "path": "../public/_nuxt/Bf-bqCS-.js"
  },
  "/_nuxt/BI0WgB5b.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"17c-xUjQVjw/V/ZPsPNJ/iByb2Csc4A\"",
    "mtime": "2026-12-29T12:39:45.119Z",
    "size": 380,
    "path": "../public/_nuxt/BI0WgB5b.js"
  },
  "/_nuxt/Bh9ZVBdf.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"283b-yoBUsJ5esE0a0LqfrvdESxRJFYw\"",
    "mtime": "2026-12-29T12:39:45.124Z",
    "size": 10299,
    "path": "../public/_nuxt/Bh9ZVBdf.js"
  },
  "/_nuxt/Bi3eaF-b.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"3bd4-4PUqMr4HIz8XuBDf73/ij/lSPeU\"",
    "mtime": "2026-12-29T12:39:45.124Z",
    "size": 15316,
    "path": "../public/_nuxt/Bi3eaF-b.js"
  },
  "/_nuxt/BikQozUp.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"c73e-IFi4KOZMtaX07R8LG7U6eofw3nE\"",
    "mtime": "2026-12-29T12:39:45.126Z",
    "size": 51006,
    "path": "../public/_nuxt/BikQozUp.js"
  },
  "/_nuxt/BjopXfon.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"18c-s52awHztq4j4OpWIqxVr0t5PlLY\"",
    "mtime": "2026-12-29T12:39:45.126Z",
    "size": 396,
    "path": "../public/_nuxt/BjopXfon.js"
  },
  "/_nuxt/Blas1BeB.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"10d-ynQ1ctMPXW5C/bDnj4qv+gFqHy4\"",
    "mtime": "2026-12-29T12:39:45.126Z",
    "size": 269,
    "path": "../public/_nuxt/Blas1BeB.js"
  },
  "/_nuxt/BLLexNNS.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"ef47-co5+BBS5X9SPxUHANBwBfQXQ6jk\"",
    "mtime": "2026-12-29T12:39:45.119Z",
    "size": 61255,
    "path": "../public/_nuxt/BLLexNNS.js"
  },
  "/_nuxt/BllTQnDY.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"2598-+qkajjBY3EAcOsrDMI6TW12J8ZM\"",
    "mtime": "2026-12-29T12:39:45.126Z",
    "size": 9624,
    "path": "../public/_nuxt/BllTQnDY.js"
  },
  "/_nuxt/BLsVyhjQ.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"dcd-qzENLo8E3zbiUCuNrxl7AKuUpu4\"",
    "mtime": "2026-12-29T12:39:45.119Z",
    "size": 3533,
    "path": "../public/_nuxt/BLsVyhjQ.js"
  },
  "/_nuxt/Bm1b7U9E.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"11171-dfc9qSfrApzqWPbwWWgMrbups7g\"",
    "mtime": "2026-12-29T12:39:45.127Z",
    "size": 70001,
    "path": "../public/_nuxt/Bm1b7U9E.js"
  },
  "/_nuxt/BNUQ1IBs.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"150-bLZnXYdewktaKHrHHc/5pJuKmk4\"",
    "mtime": "2026-12-29T12:39:45.119Z",
    "size": 336,
    "path": "../public/_nuxt/BNUQ1IBs.js"
  },
  "/_nuxt/BOqRK6ra.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"2204-ffsBsWvOzpeqtMZ6mAkG49WP+KY\"",
    "mtime": "2026-12-29T12:39:45.120Z",
    "size": 8708,
    "path": "../public/_nuxt/BOqRK6ra.js"
  },
  "/storefront/svetlana-portrait.png": {
    "type": "image/png",
    "etag": "\"13ce35-tx6Yk57xx1Xk3YGANIZkjY01jMw\"",
    "mtime": "2026-09-29T14:45:55.905Z",
    "size": 1297973,
    "path": "../public/storefront/svetlana-portrait.png"
  },
  "/storefront/svetlana-creator-video.mp4": {
    "type": "video/mp4",
    "etag": "\"174690-OtC1rccb7F9vAIUbFYZbpFJOtqQ\"",
    "mtime": "2026-09-29T14:45:55.894Z",
    "size": 1525392,
    "path": "../public/storefront/svetlana-creator-video.mp4"
  },
  "/_nuxt/BoIGozAS.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"2c-GyZNdWKHLRqgn0wj0KqwoWqM4A4\"",
    "mtime": "2026-12-29T12:39:45.127Z",
    "size": 44,
    "path": "../public/_nuxt/BoIGozAS.js"
  },
  "/_nuxt/Bp1IlztP.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"41ab-mLwnaZAATwy+ayGTCvfKOkNH97I\"",
    "mtime": "2026-12-29T12:39:45.127Z",
    "size": 16811,
    "path": "../public/_nuxt/Bp1IlztP.js"
  },
  "/_nuxt/BPrzmJx1.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"9002-6n3DZXzc/j/rUVFeC8ffRYj3l2w\"",
    "mtime": "2026-12-29T12:39:45.120Z",
    "size": 36866,
    "path": "../public/_nuxt/BPrzmJx1.js"
  },
  "/_nuxt/BqWIMKLe.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"c54-Yyk+osPA1o0cVo4zOPur4cdM1wY\"",
    "mtime": "2026-12-29T12:39:45.127Z",
    "size": 3156,
    "path": "../public/_nuxt/BqWIMKLe.js"
  },
  "/_nuxt/BRfy0fcz.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"1848-0+YijYntZ47ZcqvY5DTfxccyP7E\"",
    "mtime": "2026-12-29T12:39:45.120Z",
    "size": 6216,
    "path": "../public/_nuxt/BRfy0fcz.js"
  },
  "/_nuxt/BrhyPuMq.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"4e0f-7GJCVixVow9/Bw6JTWrQlZ4N5yU\"",
    "mtime": "2026-12-29T12:39:45.127Z",
    "size": 19983,
    "path": "../public/_nuxt/BrhyPuMq.js"
  },
  "/_nuxt/BrwOfhKy.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"5ae-58E/KNl4vM31K3aSIOPlxvWGvSg\"",
    "mtime": "2026-12-29T12:39:45.127Z",
    "size": 1454,
    "path": "../public/_nuxt/BrwOfhKy.js"
  },
  "/_nuxt/BS4WIRFy.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"106b-MsltIEF+zZ3Ly9Aod4Kf4V3uPiM\"",
    "mtime": "2026-12-29T12:39:45.120Z",
    "size": 4203,
    "path": "../public/_nuxt/BS4WIRFy.js"
  },
  "/_nuxt/BSaFdQEq.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"6b4-8sVE3+Lr3ns+2DZPHpX5tmx0Bnc\"",
    "mtime": "2026-12-29T12:39:45.121Z",
    "size": 1716,
    "path": "../public/_nuxt/BSaFdQEq.js"
  },
  "/studio-assets/svetlana.png": {
    "type": "image/png",
    "etag": "\"13ce35-tx6Yk57xx1Xk3YGANIZkjY01jMw\"",
    "mtime": "2026-09-29T14:45:55.905Z",
    "size": 1297973,
    "path": "../public/studio-assets/svetlana.png"
  },
  "/_nuxt/BtLMPUZB.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"cd-ZpxMNMQ9YqUIQdiA9/FfzUVAPNg\"",
    "mtime": "2026-12-29T12:39:45.127Z",
    "size": 205,
    "path": "../public/_nuxt/BtLMPUZB.js"
  },
  "/_nuxt/BtlxSCxh.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"120-Cndos5KwoutWpgmfqQWDNWLwIzM\"",
    "mtime": "2026-12-29T12:39:45.128Z",
    "size": 288,
    "path": "../public/_nuxt/BtlxSCxh.js"
  },
  "/_nuxt/BTWjXmKc.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"7f7e0-lLbJuu4ouG4cB7nuW1tmmBiMDwc\"",
    "mtime": "2026-12-29T12:39:45.121Z",
    "size": 522208,
    "path": "../public/_nuxt/BTWjXmKc.js"
  },
  "/_nuxt/Bufn4Ex0.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"116-ToEDpqmvkZDRrFpvq7KB84fJKGo\"",
    "mtime": "2026-12-29T12:39:45.128Z",
    "size": 278,
    "path": "../public/_nuxt/Bufn4Ex0.js"
  },
  "/_nuxt/BUwXB4R6.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"11c-kIro8xjkuiT1Sic13K3mQ1jvcCw\"",
    "mtime": "2026-12-29T12:39:45.121Z",
    "size": 284,
    "path": "../public/_nuxt/BUwXB4R6.js"
  },
  "/_nuxt/bVoad464.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"1a7e-8r5GDkItvDGalRAA7dgIPBegBzg\"",
    "mtime": "2026-12-29T12:39:45.154Z",
    "size": 6782,
    "path": "../public/_nuxt/bVoad464.js"
  },
  "/_nuxt/BVYNYJEU.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"1ff90-nkn6FEngfO8yGcwCmFrpEFbT+Ek\"",
    "mtime": "2026-12-29T12:39:45.121Z",
    "size": 130960,
    "path": "../public/_nuxt/BVYNYJEU.js"
  },
  "/_nuxt/BWOv75fJ.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"124-KqXN3BCKet+QY87p69hk08KBEFo\"",
    "mtime": "2026-12-29T12:39:45.122Z",
    "size": 292,
    "path": "../public/_nuxt/BWOv75fJ.js"
  },
  "/_nuxt/BxpiAApt.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"17c-PogtSqLkJ4uCg6P/Ac2gGDnZskQ\"",
    "mtime": "2026-12-29T12:39:45.128Z",
    "size": 380,
    "path": "../public/_nuxt/BxpiAApt.js"
  },
  "/_nuxt/BY0JT3iH.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"132-lsx+ww5D76arMEJU4B/CQIEOXSA\"",
    "mtime": "2026-12-29T12:39:45.122Z",
    "size": 306,
    "path": "../public/_nuxt/BY0JT3iH.js"
  },
  "/_nuxt/BYB_rNHp.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"d2-jNZLx1frKvTjyqsVXOi0npSAnxg\"",
    "mtime": "2026-12-29T12:39:45.122Z",
    "size": 210,
    "path": "../public/_nuxt/BYB_rNHp.js"
  },
  "/_nuxt/BZCVDAk1.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"72f2-hWY4IUU69lgk8rN9J/YVs290WEw\"",
    "mtime": "2026-12-29T12:39:45.122Z",
    "size": 29426,
    "path": "../public/_nuxt/BZCVDAk1.js"
  },
  "/_nuxt/Bzsp9kDL.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"e2c-YkCMUjDMW7YVVhHIZnAulN30rJo\"",
    "mtime": "2026-12-29T12:39:45.128Z",
    "size": 3628,
    "path": "../public/_nuxt/Bzsp9kDL.js"
  },
  "/_nuxt/BYyRUNIn.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"118-kDuKTKBJzg2KK5jVUP2pP1TsedA\"",
    "mtime": "2026-12-29T12:39:45.122Z",
    "size": 280,
    "path": "../public/_nuxt/BYyRUNIn.js"
  },
  "/studio-assets/foot.png": {
    "type": "image/png",
    "etag": "\"1b0eac-zKCTHavjmFN8pIySn689JckYqnU\"",
    "mtime": "2026-09-30T13:07:52.976Z",
    "size": 1773228,
    "path": "../public/studio-assets/foot.png"
  },
  "/_nuxt/B_e3YDP2.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"133-ilsTH5odban5R1/MAhF65w1Er3U\"",
    "mtime": "2026-12-29T12:39:45.123Z",
    "size": 307,
    "path": "../public/_nuxt/B_e3YDP2.js"
  },
  "/_nuxt/B_NihJLc.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"5f76-J37zRGmj91NVB8zbrswJEPWINss\"",
    "mtime": "2026-12-29T12:39:45.123Z",
    "size": 24438,
    "path": "../public/_nuxt/B_NihJLc.js"
  },
  "/studio-assets/hand.png": {
    "type": "image/png",
    "etag": "\"1c545a-22xuXSjihbc4jvllVGlCZk2MjFU\"",
    "mtime": "2026-09-30T13:02:39.397Z",
    "size": 1856602,
    "path": "../public/studio-assets/hand.png"
  },
  "/_nuxt/B_stXqXT.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"25f2-t30Xbw9bvRdP8GGxUW7uEcMEtEE\"",
    "mtime": "2026-12-29T12:39:45.123Z",
    "size": 9714,
    "path": "../public/_nuxt/B_stXqXT.js"
  },
  "/_nuxt/C-lADhk_.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"11c-+KfuM+IDpgF5dH+QVVdUDNC7U8M\"",
    "mtime": "2026-12-29T12:39:45.129Z",
    "size": 284,
    "path": "../public/_nuxt/C-lADhk_.js"
  },
  "/_nuxt/C-x8okh2.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"132-fO7FczyDL5DUs5GbIjBJCczOnj4\"",
    "mtime": "2026-12-29T12:39:45.129Z",
    "size": 306,
    "path": "../public/_nuxt/C-x8okh2.js"
  },
  "/_nuxt/C-6LlXoA.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"18a-QKsxdpNvyyNDV3A6Vle6V5z+SVY\"",
    "mtime": "2026-12-29T12:39:45.129Z",
    "size": 394,
    "path": "../public/_nuxt/C-6LlXoA.js"
  },
  "/_nuxt/C1L7A2wc.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"261-+6tmmOaPdYerKoiI2O0HDiPfC8s\"",
    "mtime": "2026-12-29T12:39:45.130Z",
    "size": 609,
    "path": "../public/_nuxt/C1L7A2wc.js"
  },
  "/_nuxt/C1vr50Mp.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"30e9-xtKrZhe0fhR7vD797x5FPHFFVyY\"",
    "mtime": "2026-12-29T12:39:45.130Z",
    "size": 12521,
    "path": "../public/_nuxt/C1vr50Mp.js"
  },
  "/_nuxt/C2oOEaeA.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"176-1qe07QHk026VbPuslZuJOjlFTXk\"",
    "mtime": "2026-12-29T12:39:45.130Z",
    "size": 374,
    "path": "../public/_nuxt/C2oOEaeA.js"
  },
  "/_nuxt/C5ZAwNAM.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"181-k/iODX7gA6oPm4KdHuz7sMFmWGg\"",
    "mtime": "2026-12-29T12:39:45.130Z",
    "size": 385,
    "path": "../public/_nuxt/C5ZAwNAM.js"
  },
  "/_nuxt/C6a3htrX.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"e92-Yj12yGg5VweE3WOSFgoEbWH4Wgw\"",
    "mtime": "2026-12-29T12:39:45.130Z",
    "size": 3730,
    "path": "../public/_nuxt/C6a3htrX.js"
  },
  "/_nuxt/C6zfmTMY.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"bf3-5dB6HBVG1iK8QAn026kqQYaeY8s\"",
    "mtime": "2026-12-29T12:39:45.131Z",
    "size": 3059,
    "path": "../public/_nuxt/C6zfmTMY.js"
  },
  "/_nuxt/C9_WWYNt.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"21c4-U3EsncIf3Ff1PDp6GYvU//SSUto\"",
    "mtime": "2026-12-29T12:39:45.131Z",
    "size": 8644,
    "path": "../public/_nuxt/C9_WWYNt.js"
  },
  "/_nuxt/Ca8OXvXW.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"12e-AKkeOimfABOHf6KsRvJqlG2iWhw\"",
    "mtime": "2026-12-29T12:39:45.138Z",
    "size": 302,
    "path": "../public/_nuxt/Ca8OXvXW.js"
  },
  "/_nuxt/CAK4a-cF.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"1d4-c5gNNhLf3B8gOFw5QU1i9IurLmg\"",
    "mtime": "2026-12-29T12:39:45.131Z",
    "size": 468,
    "path": "../public/_nuxt/CAK4a-cF.js"
  },
  "/_nuxt/Cakss00o.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"11c-4VRknMmZxe6x2JZpLpqT86clW78\"",
    "mtime": "2026-12-29T12:39:45.138Z",
    "size": 284,
    "path": "../public/_nuxt/Cakss00o.js"
  },
  "/_nuxt/CCEdtdTk.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"132-4DZhQppPEgcKgBqTqUiQYCWDxfw\"",
    "mtime": "2026-12-29T12:39:45.132Z",
    "size": 306,
    "path": "../public/_nuxt/CCEdtdTk.js"
  },
  "/_nuxt/CB8K2fUL.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"d2-jNZLx1frKvTjyqsVXOi0npSAnxg\"",
    "mtime": "2026-12-29T12:39:45.131Z",
    "size": 210,
    "path": "../public/_nuxt/CB8K2fUL.js"
  },
  "/studio-assets/foot-realistic-v1.png": {
    "type": "image/png",
    "etag": "\"209330-vXO5fWC5gvQG8vOUkTpOxRKH3iU\"",
    "mtime": "2026-10-26T12:04:18.067Z",
    "size": 2134832,
    "path": "../public/studio-assets/foot-realistic-v1.png"
  },
  "/_nuxt/CCHWhyvj.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"17e-9P9jKnWICfZ4jof0Mxm3ZCklkXA\"",
    "mtime": "2026-12-29T12:39:45.132Z",
    "size": 382,
    "path": "../public/_nuxt/CCHWhyvj.js"
  },
  "/_nuxt/CegtGd1f.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"3c77-D/kilhwpiX1LmLox+XF7WCCAiD8\"",
    "mtime": "2026-12-29T12:39:45.138Z",
    "size": 15479,
    "path": "../public/_nuxt/CegtGd1f.js"
  },
  "/studio-assets/hand-realistic-v1.png": {
    "type": "image/png",
    "etag": "\"250783-qwGW2xB+WsKoUfEyrU4ZM2m7Wjw\"",
    "mtime": "2026-10-26T12:01:54.559Z",
    "size": 2426755,
    "path": "../public/studio-assets/hand-realistic-v1.png"
  },
  "/_nuxt/Ceh5eCP5.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"1abcb-k8ActoZnn7vkBU4l4Sj/bGqAewc\"",
    "mtime": "2026-12-29T12:39:45.138Z",
    "size": 109515,
    "path": "../public/_nuxt/Ceh5eCP5.js"
  },
  "/_nuxt/BLm7mYWM.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"8b421-TZybe/GQcO0LCRZ6s5xC8j5vspw\"",
    "mtime": "2026-12-29T12:39:45.119Z",
    "size": 570401,
    "path": "../public/_nuxt/BLm7mYWM.js"
  },
  "/_nuxt/CEIUgpeU.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"3f68-y5jg4awpRTAwEo01CMiCUY/WOx4\"",
    "mtime": "2026-12-29T12:39:45.132Z",
    "size": 16232,
    "path": "../public/_nuxt/CEIUgpeU.js"
  },
  "/_nuxt/CF7eSB6d.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"110-fVq8K4KZaAXqQe34Y5YvOL1wRH8\"",
    "mtime": "2026-12-29T12:39:45.132Z",
    "size": 272,
    "path": "../public/_nuxt/CF7eSB6d.js"
  },
  "/_nuxt/CF7ZGMdg.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"c2-URncfGnjgJ4r/isQAGeneq3WPbI\"",
    "mtime": "2026-12-29T12:39:45.132Z",
    "size": 194,
    "path": "../public/_nuxt/CF7ZGMdg.js"
  },
  "/_nuxt/CFKuz_7N.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"12c-rURv8Liq1k4PgY1gyhMuau/6rK8\"",
    "mtime": "2026-12-29T12:39:45.133Z",
    "size": 300,
    "path": "../public/_nuxt/CFKuz_7N.js"
  },
  "/_nuxt/Cg-YMF6M.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"ab-hFcu7z/z9dmDQZSY0HqlW/65Twk\"",
    "mtime": "2026-12-29T12:39:45.139Z",
    "size": 171,
    "path": "../public/_nuxt/Cg-YMF6M.js"
  },
  "/_nuxt/Chb7CSo8.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"161-D0fR4akq2bvFaeBhrKYMCFCqhqg\"",
    "mtime": "2026-12-29T12:39:45.139Z",
    "size": 353,
    "path": "../public/_nuxt/Chb7CSo8.js"
  },
  "/_nuxt/CGlhijK5.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"180-RIktFnOhs7u1MV2ajf4zlRwThto\"",
    "mtime": "2026-12-29T12:39:45.133Z",
    "size": 384,
    "path": "../public/_nuxt/CGlhijK5.js"
  },
  "/_nuxt/ChGs1ETQ.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"120-D0I9mncCGn7TIcma5QIyOdujSoo\"",
    "mtime": "2026-12-29T12:39:45.139Z",
    "size": 288,
    "path": "../public/_nuxt/ChGs1ETQ.js"
  },
  "/_nuxt/Ci45eEew.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"116-ebowckHusKsUuZWnf6mk8e3h5YA\"",
    "mtime": "2026-12-29T12:39:45.139Z",
    "size": 278,
    "path": "../public/_nuxt/Ci45eEew.js"
  },
  "/_nuxt/CiC9U9hq.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"69-+KHSHXG1JlfnyoamovRHa0DGDjA\"",
    "mtime": "2026-12-29T12:39:45.139Z",
    "size": 105,
    "path": "../public/_nuxt/CiC9U9hq.js"
  },
  "/_nuxt/Cj5RHpoX.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"12d-0+142VNL1rMKcOuNo6rkatPdQLM\"",
    "mtime": "2026-12-29T12:39:45.139Z",
    "size": 301,
    "path": "../public/_nuxt/Cj5RHpoX.js"
  },
  "/_nuxt/CJN7SyrY.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"16d-u1cOG/b2B8VJA5HiURAJyJXJ+yI\"",
    "mtime": "2026-12-29T12:39:45.133Z",
    "size": 365,
    "path": "../public/_nuxt/CJN7SyrY.js"
  },
  "/_nuxt/CK8Djf3G.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"118-0a8BDl1zA/lO0Drzwk742xS7sr8\"",
    "mtime": "2026-12-29T12:39:45.133Z",
    "size": 280,
    "path": "../public/_nuxt/CK8Djf3G.js"
  },
  "/_nuxt/CLix52WU.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"178-KQb8ipQ+2djPoV+C2QCHwbc3HqM\"",
    "mtime": "2026-12-29T12:39:45.134Z",
    "size": 376,
    "path": "../public/_nuxt/CLix52WU.js"
  },
  "/_nuxt/CLZkmKZN.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"82c-39inFqxDDdAFpEVt046DZyuHuNg\"",
    "mtime": "2026-12-29T12:39:45.134Z",
    "size": 2092,
    "path": "../public/_nuxt/CLZkmKZN.js"
  },
  "/_nuxt/CL_c6Z6V.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"124-Ywsj8aNXNt1KkQqkoBx1yyVwl9c\"",
    "mtime": "2026-12-29T12:39:45.134Z",
    "size": 292,
    "path": "../public/_nuxt/CL_c6Z6V.js"
  },
  "/_nuxt/CN0a9Ry3.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"304-XtMV5anNJ1/ezp6EvNevguNaTYU\"",
    "mtime": "2026-12-29T12:39:45.134Z",
    "size": 772,
    "path": "../public/_nuxt/CN0a9Ry3.js"
  },
  "/_nuxt/CNJf8b7O.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"11a-fEW5L0MBko9QAqZk0qWSE7s8ySo\"",
    "mtime": "2026-12-29T12:39:45.134Z",
    "size": 282,
    "path": "../public/_nuxt/CNJf8b7O.js"
  },
  "/_nuxt/CnlHwHY3.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"103-/ooy2Hqjg8LJmx8mlxJzWwKCfE0\"",
    "mtime": "2026-12-29T12:39:45.140Z",
    "size": 259,
    "path": "../public/_nuxt/CnlHwHY3.js"
  },
  "/_nuxt/CnPHezUT.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"137-0obVVE6MpDGq1GGIrdBCK6p9HWw\"",
    "mtime": "2026-12-29T12:39:45.140Z",
    "size": 311,
    "path": "../public/_nuxt/CnPHezUT.js"
  },
  "/_nuxt/CNQ49cOS.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"15e-6D6jEhSQK/4EsAdIxzpGk5BvASE\"",
    "mtime": "2026-12-29T12:39:45.135Z",
    "size": 350,
    "path": "../public/_nuxt/CNQ49cOS.js"
  },
  "/_nuxt/CO05SMh_.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"148-4Wd99LRhn1oO6P/RGFg6+4UiEVs\"",
    "mtime": "2026-12-29T12:39:45.135Z",
    "size": 328,
    "path": "../public/_nuxt/CO05SMh_.js"
  },
  "/_nuxt/CO74qqp8.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"560-rELhZXm0pdZ6Y8ggj6rTlinISao\"",
    "mtime": "2026-12-29T12:39:45.135Z",
    "size": 1376,
    "path": "../public/_nuxt/CO74qqp8.js"
  },
  "/_nuxt/CQwYTtWg.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"71bf-eec4R57gC86At1ztqpHeqylzwcM\"",
    "mtime": "2026-12-29T12:39:45.135Z",
    "size": 29119,
    "path": "../public/_nuxt/CQwYTtWg.js"
  },
  "/_nuxt/CRONzv_X.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"12c-8QeHuvgEne8I2zLkEBufEMpudIM\"",
    "mtime": "2026-12-29T12:39:45.135Z",
    "size": 300,
    "path": "../public/_nuxt/CRONzv_X.js"
  },
  "/_nuxt/CrmChangeHistory.DKRPMFD4.css": {
    "type": "text/css; charset=utf-8",
    "etag": "\"8c5-HWt8nJuQ3v99GDPqs0R9ix9T8y8\"",
    "mtime": "2026-12-29T12:39:45.159Z",
    "size": 2245,
    "path": "../public/_nuxt/CrmChangeHistory.DKRPMFD4.css"
  },
  "/_nuxt/CrQFmTql.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"a82-nXkCOWdDRdQXVrYwGqp0+mDhPFI\"",
    "mtime": "2026-12-29T12:39:45.140Z",
    "size": 2690,
    "path": "../public/_nuxt/CrQFmTql.js"
  },
  "/_nuxt/CSiLCuzA.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"1d5d-H8I9kwyUX2FXVI2zGHBFChGG9Is\"",
    "mtime": "2026-12-29T12:39:45.136Z",
    "size": 7517,
    "path": "../public/_nuxt/CSiLCuzA.js"
  },
  "/_nuxt/CSjWTQkP.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"8141-N9dUVV0/SYNEItTLAlq5ISE+oXc\"",
    "mtime": "2026-12-29T12:39:45.136Z",
    "size": 33089,
    "path": "../public/_nuxt/CSjWTQkP.js"
  },
  "/_nuxt/CsnWAiqt.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"149-QqbEXutqh4/yR5iIQ56aae7WMWQ\"",
    "mtime": "2026-12-29T12:39:45.140Z",
    "size": 329,
    "path": "../public/_nuxt/CsnWAiqt.js"
  },
  "/_nuxt/CsZTNs66.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"11c-oDbpE58+JLLRdjV6gjohzI7MnRE\"",
    "mtime": "2026-12-29T12:39:45.140Z",
    "size": 284,
    "path": "../public/_nuxt/CsZTNs66.js"
  },
  "/_nuxt/CUf8jBT8.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"10b3-gt0C1ObUmTWIIF0Hesg7NBpCSww\"",
    "mtime": "2026-12-29T12:39:45.136Z",
    "size": 4275,
    "path": "../public/_nuxt/CUf8jBT8.js"
  },
  "/_nuxt/CvlL6boL.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"1380-R28eWriSJhqT6z/Kgo0bXOKSvgk\"",
    "mtime": "2026-12-29T12:39:45.141Z",
    "size": 4992,
    "path": "../public/_nuxt/CvlL6boL.js"
  },
  "/_nuxt/CWTmwg2k.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"12a-/1sBsEu54Kn/W3PH/V4H9bNUIio\"",
    "mtime": "2026-12-29T12:39:45.136Z",
    "size": 298,
    "path": "../public/_nuxt/CWTmwg2k.js"
  },
  "/_nuxt/CxBMso6F.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"ed-+guoOy1lk6wi1Fz9sXPDWcAx5bk\"",
    "mtime": "2026-12-29T12:39:45.141Z",
    "size": 237,
    "path": "../public/_nuxt/CxBMso6F.js"
  },
  "/_nuxt/Cxi-Thw4.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"273a-eI3j9mgnjH3hGaC+b1YD/jP1nas\"",
    "mtime": "2026-12-29T12:39:45.141Z",
    "size": 10042,
    "path": "../public/_nuxt/Cxi-Thw4.js"
  },
  "/_nuxt/CY8uW5hv.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"12e-0n2SmVfSFliiUsGnn5zHXz7EkOw\"",
    "mtime": "2026-12-29T12:39:45.137Z",
    "size": 302,
    "path": "../public/_nuxt/CY8uW5hv.js"
  },
  "/_nuxt/CyBkSTId.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"1500-bt6vhkKHiZP0ttDLrVarxafltog\"",
    "mtime": "2026-12-29T12:39:45.141Z",
    "size": 5376,
    "path": "../public/_nuxt/CyBkSTId.js"
  },
  "/_nuxt/CyCQfVdW.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"21a-T/G+HMIVxvM2GPsDK1kRNQMPmHA\"",
    "mtime": "2026-12-29T12:39:45.141Z",
    "size": 538,
    "path": "../public/_nuxt/CyCQfVdW.js"
  },
  "/_nuxt/CykAwAxP.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"ec-BaoD5wm5M+/Yicn6Bd94UHi4ueM\"",
    "mtime": "2026-12-29T12:39:45.142Z",
    "size": 236,
    "path": "../public/_nuxt/CykAwAxP.js"
  },
  "/_nuxt/CYWP3QCs.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"7a9f-UzORiT/bTkBQMoY8lQKxZj2ZUBo\"",
    "mtime": "2026-12-29T12:39:45.137Z",
    "size": 31391,
    "path": "../public/_nuxt/CYWP3QCs.js"
  },
  "/_nuxt/CZa9QywW.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"13a-urLKHUYRphvmyo4c5hwldKL6/N0\"",
    "mtime": "2026-12-29T12:39:45.137Z",
    "size": 314,
    "path": "../public/_nuxt/CZa9QywW.js"
  },
  "/_nuxt/CZhUIgr2.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"bd9d-3S/6diMftXkGYAW2rESo+xGdzyQ\"",
    "mtime": "2026-12-29T12:39:45.137Z",
    "size": 48541,
    "path": "../public/_nuxt/CZhUIgr2.js"
  },
  "/_nuxt/C_BKsGAk.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"17a-RgcjTE1DNBMxRVpMAkRVNapIELE\"",
    "mtime": "2026-12-29T12:39:45.138Z",
    "size": 378,
    "path": "../public/_nuxt/C_BKsGAk.js"
  },
  "/_nuxt/C_WB182b.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"17b-rgSqOKTy89fiiVMuJCxV9I9XWZs\"",
    "mtime": "2026-12-29T12:39:45.138Z",
    "size": 379,
    "path": "../public/_nuxt/C_WB182b.js"
  },
  "/_nuxt/D-1fTRr7.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"15b-CNdajWmJ2EKtXc+dRXXzbv1vi/Y\"",
    "mtime": "2026-12-29T12:39:45.142Z",
    "size": 347,
    "path": "../public/_nuxt/D-1fTRr7.js"
  },
  "/_nuxt/D1yvzf0L.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"16d-MNFojAgaeXDSiMIqKkWdG8fRClI\"",
    "mtime": "2026-12-29T12:39:45.142Z",
    "size": 365,
    "path": "../public/_nuxt/D1yvzf0L.js"
  },
  "/_nuxt/D2EPi-GK.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"98-pK923WzT53phR7ualIq8ulW58RM\"",
    "mtime": "2026-12-29T12:39:45.142Z",
    "size": 152,
    "path": "../public/_nuxt/D2EPi-GK.js"
  },
  "/_nuxt/D39mETxP.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"14b6-e4NYI32uM5A+x7/WQqNNGZouf14\"",
    "mtime": "2026-12-29T12:39:45.142Z",
    "size": 5302,
    "path": "../public/_nuxt/D39mETxP.js"
  },
  "/_nuxt/D3iuFN1G.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"11a-A5/g5C/44+WmxNJ6q9hTacANt6I\"",
    "mtime": "2026-12-29T12:39:45.143Z",
    "size": 282,
    "path": "../public/_nuxt/D3iuFN1G.js"
  },
  "/_nuxt/D6FjCxY4.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"2d6d9-HkzNB7LOPaoHA4HmsBf2ZP/OZR8\"",
    "mtime": "2026-12-29T12:39:45.143Z",
    "size": 186073,
    "path": "../public/_nuxt/D6FjCxY4.js"
  },
  "/_nuxt/D6JXxLQp.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"592f-W7PLsMgTtW5p6yKsJn2xzKjRCuo\"",
    "mtime": "2026-12-29T12:39:45.143Z",
    "size": 22831,
    "path": "../public/_nuxt/D6JXxLQp.js"
  },
  "/_nuxt/D6yOC0nk.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"1554-0s5VknxiO+Q7pLyzRucXmTGxq9o\"",
    "mtime": "2026-12-29T12:39:45.143Z",
    "size": 5460,
    "path": "../public/_nuxt/D6yOC0nk.js"
  },
  "/_nuxt/D84ATgYZ.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"180-mXwMfX4nHTXpV2Vi+dJYcuJLvYw\"",
    "mtime": "2026-12-29T12:39:45.143Z",
    "size": 384,
    "path": "../public/_nuxt/D84ATgYZ.js"
  },
  "/_nuxt/D9hnvQou.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"d053-nijrf36Gf9cGZ+BA5vpzmrQxPU8\"",
    "mtime": "2026-12-29T12:39:45.144Z",
    "size": 53331,
    "path": "../public/_nuxt/D9hnvQou.js"
  },
  "/_nuxt/DB0iOpCn.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"180-jSVeZ9HKAwxzsN7LwXPXgtDM1Lo\"",
    "mtime": "2026-12-29T12:39:45.144Z",
    "size": 384,
    "path": "../public/_nuxt/DB0iOpCn.js"
  },
  "/_nuxt/DaAW9hq0.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"13a-z327lPpD51KzKpiaNuxbxygH0xE\"",
    "mtime": "2026-12-29T12:39:45.147Z",
    "size": 314,
    "path": "../public/_nuxt/DaAW9hq0.js"
  },
  "/_nuxt/DBYmC8pM.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"2d1a-1Pg4U5TkpS7h1mKF9oJEdVs/deM\"",
    "mtime": "2026-12-29T12:39:45.144Z",
    "size": 11546,
    "path": "../public/_nuxt/DBYmC8pM.js"
  },
  "/_nuxt/Dc0oJXia.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"1a0-2iv91G7JRGMAqwF/Ad3sXSbR9Lw\"",
    "mtime": "2026-12-29T12:39:45.148Z",
    "size": 416,
    "path": "../public/_nuxt/Dc0oJXia.js"
  },
  "/_nuxt/DC5Xlc0w.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"116-nI24D3kO+l15YG5wwI1FRWDNeL8\"",
    "mtime": "2026-12-29T12:39:45.144Z",
    "size": 278,
    "path": "../public/_nuxt/DC5Xlc0w.js"
  },
  "/_nuxt/DcZosiJi.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"128-BQe/l2U0LmVDE5FpemYs+meaJWE\"",
    "mtime": "2026-12-29T12:39:45.148Z",
    "size": 296,
    "path": "../public/_nuxt/DcZosiJi.js"
  },
  "/_nuxt/DdU7imX9.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"57-eV7s7OjlSOHbODAqJvm1cBHF58s\"",
    "mtime": "2026-12-29T12:39:45.148Z",
    "size": 87,
    "path": "../public/_nuxt/DdU7imX9.js"
  },
  "/_nuxt/De3qW_DA.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"111-lY4mXjoeHHXpMtmxNVX2p1LEheI\"",
    "mtime": "2026-12-29T12:39:45.148Z",
    "size": 273,
    "path": "../public/_nuxt/De3qW_DA.js"
  },
  "/_nuxt/DE4aPunT.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"3bf-9pVRHTS+xXsFCX4Hj3gVO2KIm1c\"",
    "mtime": "2026-12-29T12:39:45.144Z",
    "size": 959,
    "path": "../public/_nuxt/DE4aPunT.js"
  },
  "/_nuxt/DFH8E33T.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"12d-L1wnlvN0/n5X7nI8U9cC1W+pRqg\"",
    "mtime": "2026-12-29T12:39:45.145Z",
    "size": 301,
    "path": "../public/_nuxt/DFH8E33T.js"
  },
  "/_nuxt/DgdVVLXI.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"3880-4p45YF4bvVAGD/6NaKyu8185JAI\"",
    "mtime": "2026-12-29T12:39:45.148Z",
    "size": 14464,
    "path": "../public/_nuxt/DgdVVLXI.js"
  },
  "/_nuxt/DGZLByTb.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"24a3-IlgK4DiFbJtDkRG2Qb4gF1OmV8o\"",
    "mtime": "2026-12-29T12:39:45.145Z",
    "size": 9379,
    "path": "../public/_nuxt/DGZLByTb.js"
  },
  "/_nuxt/DH3gizGn.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"1d04c-CqLwFgcYVA1lrxUphTrIQa7DG54\"",
    "mtime": "2026-12-29T12:39:45.145Z",
    "size": 118860,
    "path": "../public/_nuxt/DH3gizGn.js"
  },
  "/_nuxt/Dh6sMZ6o.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"124-B9C+TPW8C8sd1rAZcehrR/IWDHw\"",
    "mtime": "2026-12-29T12:39:45.148Z",
    "size": 292,
    "path": "../public/_nuxt/Dh6sMZ6o.js"
  },
  "/_nuxt/DIeNtDo_.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"b6f4-pEVTuDNpt3gkejT6gvpLY2RnRnM\"",
    "mtime": "2026-12-29T12:39:45.145Z",
    "size": 46836,
    "path": "../public/_nuxt/DIeNtDo_.js"
  },
  "/_nuxt/djJozvSQ.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"118-0GSGNY45GoY5miOu+w3HxmzxQ8s\"",
    "mtime": "2026-12-29T12:39:45.155Z",
    "size": 280,
    "path": "../public/_nuxt/djJozvSQ.js"
  },
  "/_nuxt/DjpkgRsn.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"c1-B5uP5leFRqq18goZ+PTa0mRQt6k\"",
    "mtime": "2026-12-29T12:39:45.148Z",
    "size": 193,
    "path": "../public/_nuxt/DjpkgRsn.js"
  },
  "/_nuxt/DJXFrCoB.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"165-rZhclXR8HJnMag3DecUJ/JL8DnQ\"",
    "mtime": "2026-12-29T12:39:45.145Z",
    "size": 357,
    "path": "../public/_nuxt/DJXFrCoB.js"
  },
  "/_nuxt/Dl9M8N7-.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"be37-DFA95EqRtATYSoe1TmavWVkROvk\"",
    "mtime": "2026-12-29T12:39:45.149Z",
    "size": 48695,
    "path": "../public/_nuxt/Dl9M8N7-.js"
  },
  "/_nuxt/DLl0GgTh.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"124-n670Tc0EtNdvBewPibLslt7q8IQ\"",
    "mtime": "2026-12-29T12:39:45.146Z",
    "size": 292,
    "path": "../public/_nuxt/DLl0GgTh.js"
  },
  "/_nuxt/dMCfaPfy.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"135-fJBKr1mC2JDbgePx6jPeNoDLdlE\"",
    "mtime": "2026-12-29T12:39:45.155Z",
    "size": 309,
    "path": "../public/_nuxt/dMCfaPfy.js"
  },
  "/_nuxt/DNaA4ZU1.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"13e-0iiUCBYuNmzP3ojJrgi7JubHNEk\"",
    "mtime": "2026-12-29T12:39:45.146Z",
    "size": 318,
    "path": "../public/_nuxt/DNaA4ZU1.js"
  },
  "/_nuxt/Dnc-AP7F.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"e1-q9BwieWtw2M3Dw3yFGidsqKbfyE\"",
    "mtime": "2026-12-29T12:39:45.149Z",
    "size": 225,
    "path": "../public/_nuxt/Dnc-AP7F.js"
  },
  "/_nuxt/DnHQAUbz.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"105-ZYeBfMeSNVzWOracOHP5fgnUvI4\"",
    "mtime": "2026-12-29T12:39:45.149Z",
    "size": 261,
    "path": "../public/_nuxt/DnHQAUbz.js"
  },
  "/_nuxt/DRSfdALL.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"18a-VMG396coxdiIUmEA2Y1eU6dV2dM\"",
    "mtime": "2026-12-29T12:39:45.146Z",
    "size": 394,
    "path": "../public/_nuxt/DRSfdALL.js"
  },
  "/_nuxt/DS_DBHFN.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"12b-pgdTNaNOcgF5ohh74wYSXECWyFQ\"",
    "mtime": "2026-12-29T12:39:45.146Z",
    "size": 299,
    "path": "../public/_nuxt/DS_DBHFN.js"
  },
  "/_nuxt/DT1hOwpl.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"199-8Q7EROZHflsCc11FY9xw+rjIuVo\"",
    "mtime": "2026-12-29T12:39:45.146Z",
    "size": 409,
    "path": "../public/_nuxt/DT1hOwpl.js"
  },
  "/_nuxt/DTjpQn49.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"183-8cZTZvfeIiUmKWRrz0yp3sCf754\"",
    "mtime": "2026-12-29T12:39:45.147Z",
    "size": 387,
    "path": "../public/_nuxt/DTjpQn49.js"
  },
  "/_nuxt/DUeD4woh.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"3aa-ZrwLS7wk6VM7hkf+vLgA0CmTdrI\"",
    "mtime": "2026-12-29T12:39:45.147Z",
    "size": 938,
    "path": "../public/_nuxt/DUeD4woh.js"
  },
  "/_nuxt/DU_IwT9-.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"c2-3t5OpBL3obt8WhJjQBUIsdej5Jk\"",
    "mtime": "2026-12-29T12:39:45.147Z",
    "size": 194,
    "path": "../public/_nuxt/DU_IwT9-.js"
  },
  "/_nuxt/DvbIskzd.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"17d-Lb5OtnWYWC6jZrA4kMCbBCJtCNY\"",
    "mtime": "2026-12-29T12:39:45.150Z",
    "size": 381,
    "path": "../public/_nuxt/DvbIskzd.js"
  },
  "/_nuxt/Dx0rLKnL.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"1f48-Wi5ZI5a7ugTDzapyjq0/EOteGOc\"",
    "mtime": "2026-12-29T12:39:45.150Z",
    "size": 8008,
    "path": "../public/_nuxt/Dx0rLKnL.js"
  },
  "/_nuxt/DzM3wkjn.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"108-HMskVcf70x2dKgm+ufKyoXHY094\"",
    "mtime": "2026-12-29T12:39:45.150Z",
    "size": 264,
    "path": "../public/_nuxt/DzM3wkjn.js"
  },
  "/_nuxt/DyB7_8FY.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"36ba0-y+kPpqnzWybNk+fq8Kd2WuZupS4\"",
    "mtime": "2026-12-29T12:39:45.150Z",
    "size": 224160,
    "path": "../public/_nuxt/DyB7_8FY.js"
  },
  "/_nuxt/D_qMlYh4.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"d16-Vj0K1mJgzyY7WF22X6KNS2Vh8XA\"",
    "mtime": "2026-12-29T12:39:45.147Z",
    "size": 3350,
    "path": "../public/_nuxt/D_qMlYh4.js"
  },
  "/_nuxt/E-oYdLnq.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"182-rP8dCpxHHV/clajbRqiX2tobX7c\"",
    "mtime": "2026-12-29T12:39:45.150Z",
    "size": 386,
    "path": "../public/_nuxt/E-oYdLnq.js"
  },
  "/_nuxt/Eh8kYrou.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"1a30-FQ/67YstBq12EZ1VXj0xsOOncJ4\"",
    "mtime": "2026-12-29T12:39:45.151Z",
    "size": 6704,
    "path": "../public/_nuxt/Eh8kYrou.js"
  },
  "/_nuxt/files.N5RyxLHk.css": {
    "type": "text/css; charset=utf-8",
    "etag": "\"1176-Z7cu6QZCtXJWizLpehIbELRHqaU\"",
    "mtime": "2026-12-29T12:39:45.161Z",
    "size": 4470,
    "path": "../public/_nuxt/files.N5RyxLHk.css"
  },
  "/_nuxt/fqC_4A_a.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"e90-1nqnP1C0s9VRK5ZbY7Zi3o0apSQ\"",
    "mtime": "2026-12-29T12:39:45.155Z",
    "size": 3728,
    "path": "../public/_nuxt/fqC_4A_a.js"
  },
  "/_nuxt/fSJGVFgB.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"ac05-S89p3Yaf98h2ALMBFZOiWC0jSg8\"",
    "mtime": "2026-12-29T12:39:45.155Z",
    "size": 44037,
    "path": "../public/_nuxt/fSJGVFgB.js"
  },
  "/_nuxt/GM1BmES-.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"12e-Yq/kRBaXM1tN5GUNGW/UqZIER60\"",
    "mtime": "2026-12-29T12:39:45.151Z",
    "size": 302,
    "path": "../public/_nuxt/GM1BmES-.js"
  },
  "/_nuxt/GPwV8OUi.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"e96-zCSMlCg+kpQkzYhy9r3dRWIsX0c\"",
    "mtime": "2026-12-29T12:39:45.151Z",
    "size": 3734,
    "path": "../public/_nuxt/GPwV8OUi.js"
  },
  "/_nuxt/Hjeda7-S.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"b9-FlR2REoat0xzqyV6PfLh8l+xVpQ\"",
    "mtime": "2026-12-29T12:39:45.151Z",
    "size": 185,
    "path": "../public/_nuxt/Hjeda7-S.js"
  },
  "/studio-assets/chic-cheerful-2.mp3": {
    "type": "audio/mpeg",
    "etag": "\"4c6005-L+ut3gRDRem2ulTdNBNsCe1npDY\"",
    "mtime": "2026-09-30T12:33:25.917Z",
    "size": 5005317,
    "path": "../public/studio-assets/chic-cheerful-2.mp3"
  },
  "/_nuxt/io7SPZO3.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"116-9WyiBhzgzeDXuhhIJ3PzlGEN4Bg\"",
    "mtime": "2026-12-29T12:39:45.156Z",
    "size": 278,
    "path": "../public/_nuxt/io7SPZO3.js"
  },
  "/_nuxt/iYPHX9yL.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"c83e-bNKb+a2ZD/1dMenq0DI8OUwOn4E\"",
    "mtime": "2026-12-29T12:39:45.155Z",
    "size": 51262,
    "path": "../public/_nuxt/iYPHX9yL.js"
  },
  "/_nuxt/j-rzCGFG.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"120-VhApEAC/epES8PIH/LOm2nxlejs\"",
    "mtime": "2026-12-29T12:39:45.156Z",
    "size": 288,
    "path": "../public/_nuxt/j-rzCGFG.js"
  },
  "/_nuxt/k9mXVJNT.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"12d-p4/HZcSymGZbsYbXGRxtKFGGfLU\"",
    "mtime": "2026-12-29T12:39:45.156Z",
    "size": 301,
    "path": "../public/_nuxt/k9mXVJNT.js"
  },
  "/_nuxt/lbwYKJmA.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"164-aYPNlCVU/045B053RhZt7x6x/U0\"",
    "mtime": "2026-12-29T12:39:45.156Z",
    "size": 356,
    "path": "../public/_nuxt/lbwYKJmA.js"
  },
  "/_nuxt/ldlmj87Z.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"699-AiNZW6K8I+oCwoCG7742x4y0oo8\"",
    "mtime": "2026-12-29T12:39:45.157Z",
    "size": 1689,
    "path": "../public/_nuxt/ldlmj87Z.js"
  },
  "/studio-assets/chic-cheerful.mp3": {
    "type": "audio/mpeg",
    "etag": "\"4fff49-uuck87VYPEWdMj0TQX2MgAesvfM\"",
    "mtime": "2026-09-30T12:32:38.324Z",
    "size": 5242697,
    "path": "../public/studio-assets/chic-cheerful.mp3"
  },
  "/_nuxt/MagfCKy0.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"15f-u4kzmZ/jsTxaAiaUD+A7FOa6ixc\"",
    "mtime": "2026-12-29T12:39:45.151Z",
    "size": 351,
    "path": "../public/_nuxt/MagfCKy0.js"
  },
  "/_nuxt/manrope-cyrillic-wght-normal.DfGDO6bq.woff2": {
    "type": "font/woff2",
    "etag": "\"3810-YmzJyqpaxCHyNi/S6wyhKx7zXZg\"",
    "mtime": "2026-12-29T12:39:45.161Z",
    "size": 14352,
    "path": "../public/_nuxt/manrope-cyrillic-wght-normal.DfGDO6bq.woff2"
  },
  "/_nuxt/manrope-greek-wght-normal.DYTlBpHj.woff2": {
    "type": "font/woff2",
    "etag": "\"2434-O/zRqSs5TbWFg/UDaRCXf6+LGD4\"",
    "mtime": "2026-12-29T12:39:45.162Z",
    "size": 9268,
    "path": "../public/_nuxt/manrope-greek-wght-normal.DYTlBpHj.woff2"
  },
  "/_nuxt/manrope-latin-ext-wght-normal.C-cYlMBm.woff2": {
    "type": "font/woff2",
    "etag": "\"3b38-kMyXtGZZMipJjaBDwHw0WkrYmag\"",
    "mtime": "2026-12-29T12:39:45.162Z",
    "size": 15160,
    "path": "../public/_nuxt/manrope-latin-ext-wght-normal.C-cYlMBm.woff2"
  },
  "/_nuxt/manrope-latin-wght-normal.B6Sd7_ZV.woff2": {
    "type": "font/woff2",
    "etag": "\"5fd4-SYz4JHtORqYsbLAAV2AccdUO7DQ\"",
    "mtime": "2026-12-29T12:39:45.162Z",
    "size": 24532,
    "path": "../public/_nuxt/manrope-latin-wght-normal.B6Sd7_ZV.woff2"
  },
  "/_nuxt/manrope-vietnamese-wght-normal.CYN2vEce.woff2": {
    "type": "font/woff2",
    "etag": "\"20c4-N6qA46I1NJWzFiR7yXfV2AdVueg\"",
    "mtime": "2026-12-29T12:39:45.162Z",
    "size": 8388,
    "path": "../public/_nuxt/manrope-vietnamese-wght-normal.CYN2vEce.woff2"
  },
  "/_nuxt/meetings.7fEVrLCN.css": {
    "type": "text/css; charset=utf-8",
    "etag": "\"1812-cpaULebew7bD6sHIqgInP3xjc6M\"",
    "mtime": "2026-12-29T12:39:45.163Z",
    "size": 6162,
    "path": "../public/_nuxt/meetings.7fEVrLCN.css"
  },
  "/_nuxt/MFBHFxmN.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"16e-vfzLLYnuV8RiR2GPJ/7rsmIZEtM\"",
    "mtime": "2026-12-29T12:39:45.151Z",
    "size": 366,
    "path": "../public/_nuxt/MFBHFxmN.js"
  },
  "/_nuxt/mfzBI27O.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"1ff8-N21JafoKOLWQu+TPIumcJm14iGs\"",
    "mtime": "2026-12-29T12:39:45.157Z",
    "size": 8184,
    "path": "../public/_nuxt/mfzBI27O.js"
  },
  "/_nuxt/mkCI9ECD.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"307-OsP+PmFovVNq66oHcw84eCNbZRI\"",
    "mtime": "2026-12-29T12:39:45.158Z",
    "size": 775,
    "path": "../public/_nuxt/mkCI9ECD.js"
  },
  "/_nuxt/MZt9b6BR.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"11e-DlUJRRMR+rLwrPTHH1XI/UzVtyQ\"",
    "mtime": "2026-12-29T12:39:45.151Z",
    "size": 286,
    "path": "../public/_nuxt/MZt9b6BR.js"
  },
  "/_nuxt/OfB9MDnE.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"12fb-OjnHDAm+JXuICBxBvftDlBvBr8Q\"",
    "mtime": "2026-12-29T12:39:45.152Z",
    "size": 4859,
    "path": "../public/_nuxt/OfB9MDnE.js"
  },
  "/_nuxt/Nd-l2KuO.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"d3-3hlf3wy8tKLpn9JnJTZNLc9Wp78\"",
    "mtime": "2026-12-29T12:39:45.151Z",
    "size": 211,
    "path": "../public/_nuxt/Nd-l2KuO.js"
  },
  "/_nuxt/pages.DT76Lu78.css": {
    "type": "text/css; charset=utf-8",
    "etag": "\"100de-t5se2RLYSHffLCwsx9kWVb9zLRI\"",
    "mtime": "2026-12-29T12:39:45.163Z",
    "size": 65758,
    "path": "../public/_nuxt/pages.DT76Lu78.css"
  },
  "/_nuxt/PaSnkEqx.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"15d-SRQJ5cVYk/rvophVy+qLN3WLAYs\"",
    "mtime": "2026-12-29T12:39:45.152Z",
    "size": 349,
    "path": "../public/_nuxt/PaSnkEqx.js"
  },
  "/_nuxt/plwM0mlp.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"19e-afVE4Rv01GsZzXmv9sou8Y3ePf8\"",
    "mtime": "2026-12-29T12:39:45.158Z",
    "size": 414,
    "path": "../public/_nuxt/plwM0mlp.js"
  },
  "/_nuxt/R2KYtkOb.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"d2-jNZLx1frKvTjyqsVXOi0npSAnxg\"",
    "mtime": "2026-12-29T12:39:45.152Z",
    "size": 210,
    "path": "../public/_nuxt/R2KYtkOb.js"
  },
  "/_nuxt/rdiZoZaY.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"17e-k7KDEFNZ2Ss02P7tpIFIO3BRvS0\"",
    "mtime": "2026-12-29T12:39:45.158Z",
    "size": 382,
    "path": "../public/_nuxt/rdiZoZaY.js"
  },
  "/_nuxt/rxBzynqh.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"50bc-bCzBbWryBVveAT+RHL7Pl1nCZzQ\"",
    "mtime": "2026-12-29T12:39:45.158Z",
    "size": 20668,
    "path": "../public/_nuxt/rxBzynqh.js"
  },
  "/_nuxt/DEGGbnTJ.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"bddd2-a7ia7huY+fHA8WLTAnYddRZsdCw\"",
    "mtime": "2026-12-29T12:39:45.112Z",
    "size": 777682,
    "path": "../public/_nuxt/DEGGbnTJ.js"
  },
  "/_nuxt/SiteContentPage.CYylren-.css": {
    "type": "text/css; charset=utf-8",
    "etag": "\"51b-KH6kFTUM5PYEw1bJqBsDuu408So\"",
    "mtime": "2026-12-29T12:39:45.159Z",
    "size": 1307,
    "path": "../public/_nuxt/SiteContentPage.CYylren-.css"
  },
  "/_nuxt/SL5fGVFM.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"13f5-muSmovxDQ+4SgeGZ1UqSro6cB+Y\"",
    "mtime": "2026-12-29T12:39:45.152Z",
    "size": 5109,
    "path": "../public/_nuxt/SL5fGVFM.js"
  },
  "/_nuxt/studio.CJEYfH1n.css": {
    "type": "text/css; charset=utf-8",
    "etag": "\"1a13a-4YWPqv182yePTqc8T5EFIXOF23k\"",
    "mtime": "2026-12-29T12:39:45.163Z",
    "size": 106810,
    "path": "../public/_nuxt/studio.CJEYfH1n.css"
  },
  "/_nuxt/tasks.Bg9i2dwH.css": {
    "type": "text/css; charset=utf-8",
    "etag": "\"a9f-q9ORgKBay7Hz7zyN0XJVeaensH8\"",
    "mtime": "2026-12-29T12:39:45.164Z",
    "size": 2719,
    "path": "../public/_nuxt/tasks.Bg9i2dwH.css"
  },
  "/_nuxt/TSy1P2j_.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"10c-jps6bCbajH6dmVwhNQicB9hRp9c\"",
    "mtime": "2026-12-29T12:39:45.153Z",
    "size": 268,
    "path": "../public/_nuxt/TSy1P2j_.js"
  },
  "/_nuxt/UQcZjkWR.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"df-1GIIm29znH51SrsuOCx3IRWfbEw\"",
    "mtime": "2026-12-29T12:39:45.153Z",
    "size": 223,
    "path": "../public/_nuxt/UQcZjkWR.js"
  },
  "/_nuxt/v8V4zOW2.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"9f1b-0u2FVCpqraQj75qZc9LfJ1Uisxc\"",
    "mtime": "2026-12-29T12:39:45.158Z",
    "size": 40731,
    "path": "../public/_nuxt/v8V4zOW2.js"
  },
  "/_nuxt/V5Zz4nCH.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"182-8mRn5QP11knZiTswlOf1plVYCzs\"",
    "mtime": "2026-12-29T12:39:45.153Z",
    "size": 386,
    "path": "../public/_nuxt/V5Zz4nCH.js"
  },
  "/_nuxt/VSOl6q6H.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"203c-1dHxZB8uHQPKaY2njYB8ijM/Cr0\"",
    "mtime": "2026-12-29T12:39:45.153Z",
    "size": 8252,
    "path": "../public/_nuxt/VSOl6q6H.js"
  },
  "/_nuxt/WJ8nJUC2.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"15f-In4+h2Zw80rgU07Vtjl1XqCdKGw\"",
    "mtime": "2026-12-29T12:39:45.153Z",
    "size": 351,
    "path": "../public/_nuxt/WJ8nJUC2.js"
  },
  "/_nuxt/XOo9QC-w.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"19f-UBbG/WCknM1lURcy5Q4tw8q2AdU\"",
    "mtime": "2026-12-29T12:39:45.154Z",
    "size": 415,
    "path": "../public/_nuxt/XOo9QC-w.js"
  },
  "/_nuxt/y9yM5KuT.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"118-ERJ47U5x9LFgSMjchEqFI2qW+X8\"",
    "mtime": "2026-12-29T12:39:45.159Z",
    "size": 280,
    "path": "../public/_nuxt/y9yM5KuT.js"
  },
  "/_nuxt/ZjTFt1RJ.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"11c-qYpfVQIiVFGbEqqekEkYSGzDgzU\"",
    "mtime": "2026-12-29T12:39:45.154Z",
    "size": 284,
    "path": "../public/_nuxt/ZjTFt1RJ.js"
  },
  "/_nuxt/zjyCEi0j.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"11e-oLj0u83AX0UbUiu0Q12dxVtHN4M\"",
    "mtime": "2026-12-29T12:39:45.159Z",
    "size": 286,
    "path": "../public/_nuxt/zjyCEi0j.js"
  },
  "/_nuxt/zMzfC2gW.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"eb1-O49BlNE0AiGoOxWcsm/uCl2bx78\"",
    "mtime": "2026-12-29T12:39:45.159Z",
    "size": 3761,
    "path": "../public/_nuxt/zMzfC2gW.js"
  },
  "/_nuxt/Zv3cDiUr.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"b61d-PYdnH9DquU4d/Q0gpNS2Zwg8EAg\"",
    "mtime": "2026-12-29T12:39:45.154Z",
    "size": 46621,
    "path": "../public/_nuxt/Zv3cDiUr.js"
  },
  "/_nuxt/zVv3GTH4.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"a8d-woq4/u4Di52B+ouVFm/UWh1fZ/M\"",
    "mtime": "2026-12-29T12:39:45.159Z",
    "size": 2701,
    "path": "../public/_nuxt/zVv3GTH4.js"
  },
  "/_nuxt/_je20yzo.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"179-4ajhBnkj9n2b9y0bntSYmZmHf48\"",
    "mtime": "2026-12-29T12:39:45.154Z",
    "size": 377,
    "path": "../public/_nuxt/_je20yzo.js"
  },
  "/crm/brands/cdek.svg": {
    "type": "image/svg+xml",
    "etag": "\"6f3-DsuaCLkfHNnJQbr087Yehtu2TVQ\"",
    "mtime": "2026-09-29T14:45:55.866Z",
    "size": 1779,
    "path": "../public/crm/brands/cdek.svg"
  },
  "/crm/brands/cloudkassir.png": {
    "type": "image/png",
    "etag": "\"713-lpdS5HgERLUBtQvPpDO5Yv3MRcM\"",
    "mtime": "2026-10-07T08:43:48.873Z",
    "size": 1811,
    "path": "../public/crm/brands/cloudkassir.png"
  },
  "/crm/brands/max.svg": {
    "type": "image/svg+xml",
    "etag": "\"1203b-xlTvX4IdI4U1hfwXQleCe+b+2l8\"",
    "mtime": "2026-09-29T14:45:55.885Z",
    "size": 73787,
    "path": "../public/crm/brands/max.svg"
  },
  "/crm/brands/one_c.svg": {
    "type": "image/svg+xml",
    "etag": "\"ffa-fdDGhy/LFvK5egcKk+wrZpeTVNg\"",
    "mtime": "2026-09-29T14:45:55.868Z",
    "size": 4090,
    "path": "../public/crm/brands/one_c.svg"
  },
  "/crm/brands/ozon.svg": {
    "type": "image/svg+xml",
    "etag": "\"b3e-XEAPvpECGJBTMUMAgqYXz+vaRkw\"",
    "mtime": "2026-09-29T14:45:55.868Z",
    "size": 2878,
    "path": "../public/crm/brands/ozon.svg"
  },
  "/crm/brands/ozon_logistics.svg": {
    "type": "image/svg+xml",
    "etag": "\"b3e-XEAPvpECGJBTMUMAgqYXz+vaRkw\"",
    "mtime": "2026-09-29T14:45:55.868Z",
    "size": 2878,
    "path": "../public/crm/brands/ozon_logistics.svg"
  },
  "/crm/brands/sms_aero.svg": {
    "type": "image/svg+xml",
    "etag": "\"fea-GQLylYK6auK7RQ0s9msZkz0/J1o\"",
    "mtime": "2026-09-29T14:45:55.868Z",
    "size": 4074,
    "path": "../public/crm/brands/sms_aero.svg"
  },
  "/crm/brands/telegram.svg": {
    "type": "image/svg+xml",
    "etag": "\"abe-BdsFutjt4Zc+Ych9kteYWqRIwMI\"",
    "mtime": "2026-09-29T14:45:55.868Z",
    "size": 2750,
    "path": "../public/crm/brands/telegram.svg"
  },
  "/crm/brands/vk.svg": {
    "type": "image/svg+xml",
    "etag": "\"6a2-PYU6I8LR0Jy+dNrnIp54opl5oL8\"",
    "mtime": "2026-09-29T14:45:55.869Z",
    "size": 1698,
    "path": "../public/crm/brands/vk.svg"
  },
  "/crm/brands/wildberries.svg": {
    "type": "image/svg+xml",
    "etag": "\"e1e-0Gy8b+D7HCLWzfD14BuetIrYe38\"",
    "mtime": "2026-09-29T14:45:55.869Z",
    "size": 3614,
    "path": "../public/crm/brands/wildberries.svg"
  },
  "/crm/brands/yandex_delivery.svg": {
    "type": "image/svg+xml",
    "etag": "\"3431-SYbk9jynBvyBoYdKPIL6fLAcncw\"",
    "mtime": "2026-09-29T14:45:55.869Z",
    "size": 13361,
    "path": "../public/crm/brands/yandex_delivery.svg"
  },
  "/crm/brands/yandex_market.svg": {
    "type": "image/svg+xml",
    "etag": "\"c62-M0z9MX4yyIhMa1NDdUi0REL7CIg\"",
    "mtime": "2026-09-29T14:45:55.869Z",
    "size": 3170,
    "path": "../public/crm/brands/yandex_market.svg"
  },
  "/crm/brands/yookassa.svg": {
    "type": "image/svg+xml",
    "etag": "\"8c6-Jj7+yp3fzJXHR+lGopvIqG3HfPs\"",
    "mtime": "2026-09-29T14:45:55.870Z",
    "size": 2246,
    "path": "../public/crm/brands/yookassa.svg"
  },
  "/fonts/mont/LICENSE.pdf": {
    "type": "application/pdf",
    "etag": "\"1f6c5-mRhbPA0lpbqdxnBlYWT3skpXA5w\"",
    "mtime": "2026-09-29T14:45:55.874Z",
    "size": 128709,
    "path": "../public/fonts/mont/LICENSE.pdf"
  },
  "/fonts/mont/Mont-Bold.woff2": {
    "type": "font/woff2",
    "etag": "\"b144-DoEBn+uV32hbcqLY4972ozY9mMI\"",
    "mtime": "2026-10-08T07:21:25.998Z",
    "size": 45380,
    "path": "../public/fonts/mont/Mont-Bold.woff2"
  },
  "/fonts/mont/Mont-HeavyDEMO.otf": {
    "type": "font/otf",
    "etag": "\"21924-dFrbK3DaiJQxlpzalo4Z5OzSCb0\"",
    "mtime": "2026-09-29T14:45:55.875Z",
    "size": 137508,
    "path": "../public/fonts/mont/Mont-HeavyDEMO.otf"
  },
  "/fonts/mont/Mont-Regular.woff2": {
    "type": "font/woff2",
    "etag": "\"b364-gDCil2yNMdqYQGH0pTcX04jJZA0\"",
    "mtime": "2026-10-08T07:21:26.169Z",
    "size": 45924,
    "path": "../public/fonts/mont/Mont-Regular.woff2"
  },
  "/crm/pwa/connection.json": {
    "type": "application/json",
    "etag": "\"1c-zMNLxzaYG0p2P9cCSTcjim/pVH0\"",
    "mtime": "2026-09-29T14:45:55.870Z",
    "size": 28,
    "path": "../public/crm/pwa/connection.json"
  },
  "/crm/pwa/icon-180.png": {
    "type": "image/png",
    "etag": "\"c29-mrJSHmn5IbLTOeOluv02P66R28M\"",
    "mtime": "2026-09-29T14:45:55.870Z",
    "size": 3113,
    "path": "../public/crm/pwa/icon-180.png"
  },
  "/crm/pwa/icon-192.png": {
    "type": "image/png",
    "etag": "\"1095-I1Om8uLcNQx8LmTL01KXMpZfZP4\"",
    "mtime": "2026-09-29T14:45:55.870Z",
    "size": 4245,
    "path": "../public/crm/pwa/icon-192.png"
  },
  "/crm/pwa/icon-512.png": {
    "type": "image/png",
    "etag": "\"4108-fsz4I3liLFag82Age6MilSdtHWw\"",
    "mtime": "2026-09-29T14:45:55.870Z",
    "size": 16648,
    "path": "../public/crm/pwa/icon-512.png"
  },
  "/crm/pwa/icon-maskable-512.png": {
    "type": "image/png",
    "etag": "\"2ce9-7bHxW292sZer1eaBmjcP0nx09Qs\"",
    "mtime": "2026-09-29T14:45:55.870Z",
    "size": 11497,
    "path": "../public/crm/pwa/icon-maskable-512.png"
  },
  "/crm/pwa/offline.css": {
    "type": "text/css; charset=utf-8",
    "etag": "\"52c-0Q28s0HrVoteVSLO4slH0K6eSsM\"",
    "mtime": "2026-10-08T07:25:58.170Z",
    "size": 1324,
    "path": "../public/crm/pwa/offline.css"
  },
  "/crm/pwa/icon.svg": {
    "type": "image/svg+xml",
    "etag": "\"ec5-12QHn1lXkSXhFKGzZaPrdAvN8oY\"",
    "mtime": "2026-09-29T14:45:55.872Z",
    "size": 3781,
    "path": "../public/crm/pwa/icon.svg"
  },
  "/crm/pwa/offline.html": {
    "type": "text/html; charset=utf-8",
    "etag": "\"3f0-3fMEojWYxFEq2GhRBMlU/kGAHsw\"",
    "mtime": "2026-10-08T07:24:14.182Z",
    "size": 1008,
    "path": "../public/crm/pwa/offline.html"
  },
  "/crm/pwa/offline.js": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"450-BXmI0eddaYIs0wbI8SLFnqAhwnI\"",
    "mtime": "2026-09-29T14:45:55.872Z",
    "size": 1104,
    "path": "../public/crm/pwa/offline.js"
  },
  "/storefront/desktop/about-portrait.webp": {
    "type": "image/webp",
    "etag": "\"1bdc4-PDyygd/dtjZt8clIBk+ouKbKkrw\"",
    "mtime": "2026-11-23T10:44:14.461Z",
    "size": 114116,
    "path": "../public/storefront/desktop/about-portrait.webp"
  },
  "/storefront/desktop/booking-manage.png": {
    "type": "image/png",
    "etag": "\"187cb-G+5y8ZgGmMGr7QvNrlEtbPp0CRU\"",
    "mtime": "2026-12-28T06:57:22.105Z",
    "size": 100299,
    "path": "../public/storefront/desktop/booking-manage.png"
  },
  "/storefront/desktop/booking-service.png": {
    "type": "image/png",
    "etag": "\"18b7e-/xnePltXCjanDCN66Gi07nmPT2s\"",
    "mtime": "2026-12-28T06:57:21.640Z",
    "size": 101246,
    "path": "../public/storefront/desktop/booking-service.png"
  },
  "/storefront/desktop/booking-time.png": {
    "type": "image/png",
    "etag": "\"1ef47-N4Z0X7LChh0kQFNWnKifmVArOA4\"",
    "mtime": "2026-12-28T06:57:21.845Z",
    "size": 126791,
    "path": "../public/storefront/desktop/booking-time.png"
  },
  "/storefront/desktop/brand-gallery-1.jpg": {
    "type": "image/jpeg",
    "etag": "\"21bb7-11mDRgmr+1WWRKfh72kDZtTIs8s\"",
    "mtime": "2026-11-23T14:09:40.741Z",
    "size": 138167,
    "path": "../public/storefront/desktop/brand-gallery-1.jpg"
  },
  "/storefront/desktop/brand-gallery-2.jpg": {
    "type": "image/jpeg",
    "etag": "\"2215f-ymr6rBSYxRLN+JJjrJPq0pcoiqM\"",
    "mtime": "2026-11-23T14:09:40.817Z",
    "size": 139615,
    "path": "../public/storefront/desktop/brand-gallery-2.jpg"
  },
  "/storefront/desktop/brand-gallery-3.jpg": {
    "type": "image/jpeg",
    "etag": "\"2098a-eMl3v06Vu9hKvnorosm3TaH1aCQ\"",
    "mtime": "2026-11-23T14:09:40.822Z",
    "size": 133514,
    "path": "../public/storefront/desktop/brand-gallery-3.jpg"
  },
  "/storefront/desktop/brand-portrait.webp": {
    "type": "image/webp",
    "etag": "\"130d4-0XQIaEdp+YQ/IBFSlDKJk16sbhk\"",
    "mtime": "2026-11-23T10:44:14.465Z",
    "size": 78036,
    "path": "../public/storefront/desktop/brand-portrait.webp"
  },
  "/storefront/desktop/business-base.webp": {
    "type": "image/webp",
    "etag": "\"3754-GdIp+pNg/mkg+mCDmgdNUtAlOcI\"",
    "mtime": "2026-11-23T10:44:14.462Z",
    "size": 14164,
    "path": "../public/storefront/desktop/business-base.webp"
  },
  "/storefront/desktop/business-gel.webp": {
    "type": "image/webp",
    "etag": "\"4574-CZFIlDS8/aXGDPV52uNk5E2oqA0\"",
    "mtime": "2026-11-23T10:44:14.462Z",
    "size": 17780,
    "path": "../public/storefront/desktop/business-gel.webp"
  },
  "/storefront/desktop/business-scene.webp": {
    "type": "image/webp",
    "etag": "\"ad5c-9y+y7A3T3Djdu64RAqSgh73k91k\"",
    "mtime": "2026-11-23T10:44:14.463Z",
    "size": 44380,
    "path": "../public/storefront/desktop/business-scene.webp"
  },
  "/storefront/desktop/business-tools.webp": {
    "type": "image/webp",
    "etag": "\"7d12-hX4bk4T1dSyBbGjup4eKWim15iY\"",
    "mtime": "2026-11-23T10:44:14.463Z",
    "size": 32018,
    "path": "../public/storefront/desktop/business-tools.webp"
  },
  "/storefront/desktop/catalog-banner.webp": {
    "type": "image/webp",
    "etag": "\"15f1e-hpTbWGH98PDhd0tFmbmDQ/3AsTY\"",
    "mtime": "2026-12-02T08:44:26.879Z",
    "size": 89886,
    "path": "../public/storefront/desktop/catalog-banner.webp"
  },
  "/storefront/desktop/footer-logo.png": {
    "type": "image/png",
    "etag": "\"28d3-kM/D0sBn9WyqtdsSBuYHXQiWYtA\"",
    "mtime": "2026-11-23T14:16:28.312Z",
    "size": 10451,
    "path": "../public/storefront/desktop/footer-logo.png"
  },
  "/storefront/desktop/founder-cutout.webp": {
    "type": "image/webp",
    "etag": "\"63e6-gtSQ88mgOKmsU3HnomLkSOquHHo\"",
    "mtime": "2026-11-23T10:44:14.466Z",
    "size": 25574,
    "path": "../public/storefront/desktop/founder-cutout.webp"
  },
  "/storefront/desktop/concrete.jpg": {
    "type": "image/jpeg",
    "etag": "\"595de-tPM0BBt0b1lq+46+aE4QGaBBWYg\"",
    "mtime": "2026-11-23T10:44:14.457Z",
    "size": 366046,
    "path": "../public/storefront/desktop/concrete.jpg"
  },
  "/storefront/desktop/founder-portrait.webp": {
    "type": "image/webp",
    "etag": "\"1995a-znqceHb8s9+TZ1bb6qwovUjBEQs\"",
    "mtime": "2026-11-23T10:44:14.466Z",
    "size": 104794,
    "path": "../public/storefront/desktop/founder-portrait.webp"
  },
  "/storefront/desktop/intro-black.woff": {
    "type": "font/woff",
    "etag": "\"315c-phzTwa+J2HoEFIYSxQE8YrAJUR0\"",
    "mtime": "2026-11-23T10:44:14.454Z",
    "size": 12636,
    "path": "../public/storefront/desktop/intro-black.woff"
  },
  "/_nuxt/entry.CdfPlFl2.css": {
    "type": "text/css; charset=utf-8",
    "etag": "\"192a18-e3NL4RR+hrGvrTTDEk5JQnnbxVA\"",
    "mtime": "2026-12-29T12:39:45.161Z",
    "size": 1649176,
    "path": "../public/_nuxt/entry.CdfPlFl2.css"
  },
  "/storefront/desktop/logo.png": {
    "type": "image/png",
    "etag": "\"864e-cp606rKamkBz/WSVdLV9yvVRp28\"",
    "mtime": "2026-11-23T10:44:14.465Z",
    "size": 34382,
    "path": "../public/storefront/desktop/logo.png"
  },
  "/storefront/desktop/mont-black.woff": {
    "type": "font/woff",
    "etag": "\"6494-29auWBgo0WlCy+yWOn1+tCddDiA\"",
    "mtime": "2026-11-23T10:44:14.454Z",
    "size": 25748,
    "path": "../public/storefront/desktop/mont-black.woff"
  },
  "/storefront/desktop/mont-extrabold.woff": {
    "type": "font/woff",
    "etag": "\"6ae0-pOg1jv7H1i2pmPrV4AH+QtJNuEI\"",
    "mtime": "2026-11-23T10:44:14.454Z",
    "size": 27360,
    "path": "../public/storefront/desktop/mont-extrabold.woff"
  },
  "/storefront/desktop/mont-regular.woff": {
    "type": "font/woff",
    "etag": "\"675c-eVBvKN53uvKmY5Taiwteg/4DJ54\"",
    "mtime": "2026-11-23T10:44:14.453Z",
    "size": 26460,
    "path": "../public/storefront/desktop/mont-regular.woff"
  },
  "/storefront/desktop/mont-semibold.woff": {
    "type": "font/woff",
    "etag": "\"679c-6xYxfetuGpIisuQ/zUT4wgQh47Q\"",
    "mtime": "2026-11-23T10:44:14.453Z",
    "size": 26524,
    "path": "../public/storefront/desktop/mont-semibold.woff"
  },
  "/storefront/desktop/product-brush.webp": {
    "type": "image/webp",
    "etag": "\"cf2e-0zxzP3sZ2aoNVrbEPdhScww4WwI\"",
    "mtime": "2026-11-23T10:44:14.462Z",
    "size": 53038,
    "path": "../public/storefront/desktop/product-brush.webp"
  },
  "/_nuxt/pdf.worker.min.BmVo14Nb.mjs": {
    "type": "text/javascript; charset=utf-8",
    "etag": "\"1418aa-Lz7lnu+KQz6qCgkYkL1GAASHcgc\"",
    "mtime": "2026-12-29T12:39:45.163Z",
    "size": 1317034,
    "path": "../public/_nuxt/pdf.worker.min.BmVo14Nb.mjs"
  },
  "/storefront/desktop/product-swatch.webp": {
    "type": "image/webp",
    "etag": "\"1d8c-CubWFBQy3ME984ckTsyZquEHMp0\"",
    "mtime": "2026-11-23T10:44:14.462Z",
    "size": 7564,
    "path": "../public/storefront/desktop/product-swatch.webp"
  },
  "/storefront/desktop/referral-materials.webp": {
    "type": "image/webp",
    "etag": "\"f668-R8nWOU3d2uQeXoFFA7favHXiYvo\"",
    "mtime": "2026-11-23T10:44:14.464Z",
    "size": 63080,
    "path": "../public/storefront/desktop/referral-materials.webp"
  },
  "/storefront/desktop/referral-tools.webp": {
    "type": "image/webp",
    "etag": "\"2033c-2W+fEAqDMrzcWyfJuTneQtbebgQ\"",
    "mtime": "2026-11-23T10:44:14.464Z",
    "size": 131900,
    "path": "../public/storefront/desktop/referral-tools.webp"
  },
  "/storefront/desktop/tool-burr.webp": {
    "type": "image/webp",
    "etag": "\"5834-LaM3phQ9X9a8NbwmzZZMFuB86Ow\"",
    "mtime": "2026-11-23T10:44:14.460Z",
    "size": 22580,
    "path": "../public/storefront/desktop/tool-burr.webp"
  },
  "/storefront/desktop/tool-closed.webp": {
    "type": "image/webp",
    "etag": "\"66e6-L+51JgoBdSloA96hIuW6zhTxJ3w\"",
    "mtime": "2026-11-23T10:44:14.459Z",
    "size": 26342,
    "path": "../public/storefront/desktop/tool-closed.webp"
  },
  "/storefront/desktop/tool-empty.webp": {
    "type": "image/webp",
    "etag": "\"7796-IjQhJdqcNVoj8OL25BqHHCp7ZnA\"",
    "mtime": "2026-11-23T12:42:11.750Z",
    "size": 30614,
    "path": "../public/storefront/desktop/tool-empty.webp"
  },
  "/storefront/desktop/tool-gel.webp": {
    "type": "image/webp",
    "etag": "\"7abc-ID9x9/K0ngEqnu3lzBZQbHLEJBQ\"",
    "mtime": "2026-11-23T10:44:14.459Z",
    "size": 31420,
    "path": "../public/storefront/desktop/tool-gel.webp"
  },
  "/storefront/desktop/tool-lid.webp": {
    "type": "image/webp",
    "etag": "\"4eb6-pVbm0UTeoXTgB635qamXwX0LaS4\"",
    "mtime": "2026-11-23T10:44:14.459Z",
    "size": 20150,
    "path": "../public/storefront/desktop/tool-lid.webp"
  },
  "/storefront/desktop/tool-scissors.webp": {
    "type": "image/webp",
    "etag": "\"6368-uYx6bcgJCkYc9jxqBLRoJAhyiAA\"",
    "mtime": "2026-11-23T10:44:14.460Z",
    "size": 25448,
    "path": "../public/storefront/desktop/tool-scissors.webp"
  },
  "/storefront/desktop/world-coastlines.png": {
    "type": "image/png",
    "etag": "\"2c4e9-7qr7bGRlhfy2qXdPK9fDDcUXByE\"",
    "mtime": "2026-11-23T15:36:22.619Z",
    "size": 181481,
    "path": "../public/storefront/desktop/world-coastlines.png"
  },
  "/storefront/desktop/world-territories.png": {
    "type": "image/png",
    "etag": "\"8e3d-bW7Pn9Z1N9+87Avn5JyEBADOUvs\"",
    "mtime": "2026-11-23T15:36:22.619Z",
    "size": 36413,
    "path": "../public/storefront/desktop/world-territories.png"
  },
  "/storefront/desktop/world-territory-glow.png": {
    "type": "image/png",
    "etag": "\"126fa-642CCtQQyuZ0yneynUd7AZKnEQQ\"",
    "mtime": "2026-11-23T15:58:20.240Z",
    "size": 75514,
    "path": "../public/storefront/desktop/world-territory-glow.png"
  },
  "/storefront/categories/cutters.jpg": {
    "type": "image/jpeg",
    "etag": "\"18e7d-K/GtECUIi+bQ60kAShnkRf3Uz2E\"",
    "mtime": "2026-09-29T14:45:55.879Z",
    "size": 102013,
    "path": "../public/storefront/categories/cutters.jpg"
  },
  "/storefront/categories/bases.jpg": {
    "type": "image/jpeg",
    "etag": "\"1ed7f-Y3ibL51nuiVc/MPyGc95nA0FL6E\"",
    "mtime": "2026-09-29T14:45:55.877Z",
    "size": 126335,
    "path": "../public/storefront/categories/bases.jpg"
  },
  "/storefront/categories/gel-polish.jpg": {
    "type": "image/jpeg",
    "etag": "\"13eaa-m/uwaFhlKSVL3Ys1y9XPbU2luLA\"",
    "mtime": "2026-09-29T14:45:55.879Z",
    "size": 81578,
    "path": "../public/storefront/categories/gel-polish.jpg"
  },
  "/storefront/categories/tops.jpg": {
    "type": "image/jpeg",
    "etag": "\"dce0-sBl0LPmUi5mKmTXtPCvNpnqXNmg\"",
    "mtime": "2026-09-29T14:45:55.881Z",
    "size": 56544,
    "path": "../public/storefront/categories/tops.jpg"
  },
  "/storefront/categories/instruments.jpg": {
    "type": "image/jpeg",
    "etag": "\"99f6-7Borox2yIbQ8Gah7frTHEVseouY\"",
    "mtime": "2026-09-29T14:45:55.880Z",
    "size": 39414,
    "path": "../public/storefront/categories/instruments.jpg"
  },
  "/storefront/categories/gels.jpg": {
    "type": "image/jpeg",
    "etag": "\"2837e-MncTrTOfCprKZnMQZOQLrVZbW8w\"",
    "mtime": "2026-09-29T14:45:55.880Z",
    "size": 164734,
    "path": "../public/storefront/categories/gels.jpg"
  },
  "/crm/backgrounds/dark.png": {
    "type": "image/png",
    "etag": "\"15daea-cMcE+VQq7D7LgnpNa57ihcEgrgs\"",
    "mtime": "2026-10-08T11:19:06.004Z",
    "size": 1432298,
    "path": "../public/crm/backgrounds/dark.png"
  },
  "/storefront/icons/instagram.svg": {
    "type": "image/svg+xml",
    "etag": "\"10d-rvzkTEWyzGahchte2wnTQ6PWAoA\"",
    "mtime": "2026-09-29T14:45:55.884Z",
    "size": 269,
    "path": "../public/storefront/icons/instagram.svg"
  },
  "/storefront/icons/max.svg": {
    "type": "image/svg+xml",
    "etag": "\"1203b-xlTvX4IdI4U1hfwXQleCe+b+2l8\"",
    "mtime": "2026-09-29T14:45:55.885Z",
    "size": 73787,
    "path": "../public/storefront/icons/max.svg"
  },
  "/crm/backgrounds/light.png": {
    "type": "image/png",
    "etag": "\"10c041-CgaC+7OgfPffmgKdBwK9REaKgrw\"",
    "mtime": "2026-10-08T11:19:00.737Z",
    "size": 1097793,
    "path": "../public/crm/backgrounds/light.png"
  },
  "/storefront/icons/telegram.svg": {
    "type": "image/svg+xml",
    "etag": "\"2e6-AnwhvypDeZB+7Aiuo0JsN1SOnNY\"",
    "mtime": "2026-09-29T14:45:55.885Z",
    "size": 742,
    "path": "../public/storefront/icons/telegram.svg"
  },
  "/storefront/icons/vk-id.svg": {
    "type": "image/svg+xml",
    "etag": "\"31b-07X51gX1Yf8kjSXcQhzxHVxApCw\"",
    "mtime": "2026-09-29T14:45:55.886Z",
    "size": 795,
    "path": "../public/storefront/icons/vk-id.svg"
  },
  "/storefront/icons/vk.svg": {
    "type": "image/svg+xml",
    "etag": "\"4fe-zxxPkZ4GmsxmthF1OrFl77UYK5c\"",
    "mtime": "2026-09-29T14:45:55.886Z",
    "size": 1278,
    "path": "../public/storefront/icons/vk.svg"
  },
  "/storefront/icons/yandex-id.svg": {
    "type": "image/svg+xml",
    "etag": "\"18d-bzPKkC0luvTee4oKuV4dub83gsI\"",
    "mtime": "2026-09-29T14:45:55.886Z",
    "size": 397,
    "path": "../public/storefront/icons/yandex-id.svg"
  },
  "/storefront/icons/youtube.svg": {
    "type": "image/svg+xml",
    "etag": "\"e6-9fyKTWRIG/RmcTqo1yRASNXkbwI\"",
    "mtime": "2026-09-29T14:45:55.886Z",
    "size": 230,
    "path": "../public/storefront/icons/youtube.svg"
  },
  "/storefront/home/account.svg": {
    "type": "image/svg+xml",
    "etag": "\"71e-jyPmJtNwjPlAVxE+UNSy5TznvuM\"",
    "mtime": "2026-10-12T09:22:22.485Z",
    "size": 1822,
    "path": "../public/storefront/home/account.svg"
  },
  "/storefront/home/cart.svg": {
    "type": "image/svg+xml",
    "etag": "\"b6b-f0cY8i2sMoLTwTEPnGy8OwaUXBQ\"",
    "mtime": "2026-10-12T09:22:22.799Z",
    "size": 2923,
    "path": "../public/storefront/home/cart.svg"
  },
  "/storefront/home/club-wordmark.svg": {
    "type": "image/svg+xml",
    "etag": "\"1021-8hmHhCmVeaMTAvIF/yRmfa6dsEE\"",
    "mtime": "2026-10-12T09:22:26.678Z",
    "size": 4129,
    "path": "../public/storefront/home/club-wordmark.svg"
  },
  "/storefront/home/eyedropper.svg": {
    "type": "image/svg+xml",
    "etag": "\"d7e-dfvqgRcSozPctlLQIA0Ez7mprew\"",
    "mtime": "2026-10-12T09:22:28.880Z",
    "size": 3454,
    "path": "../public/storefront/home/eyedropper.svg"
  },
  "/storefront/home/footer-signature.png": {
    "type": "image/png",
    "etag": "\"34ce4-R+SXina7R+1kZ9ZZX1oCg+BdoVo\"",
    "mtime": "2026-10-12T09:22:21.851Z",
    "size": 216292,
    "path": "../public/storefront/home/footer-signature.png"
  },
  "/storefront/home/footer-wordmark.svg": {
    "type": "image/svg+xml",
    "etag": "\"97e-Hogi2xqs7snaMBEBQ4W2PK5IndA\"",
    "mtime": "2026-10-12T09:22:22.167Z",
    "size": 2430,
    "path": "../public/storefront/home/footer-wordmark.svg"
  },
  "/storefront/home/hero-wordmark.svg": {
    "type": "image/svg+xml",
    "etag": "\"174d-4Z1JbawmCLGzZoEnqWFQEGDY4cg\"",
    "mtime": "2026-10-12T09:22:26.052Z",
    "size": 5965,
    "path": "../public/storefront/home/hero-wordmark.svg"
  },
  "/storefront/home/orbit-inner.svg": {
    "type": "image/svg+xml",
    "etag": "\"3a3-Mrg0M3KWLYDQSBr5LpzvYT72gXQ\"",
    "mtime": "2026-10-12T09:22:27.605Z",
    "size": 931,
    "path": "../public/storefront/home/orbit-inner.svg"
  },
  "/storefront/home/orbit-outer.svg": {
    "type": "image/svg+xml",
    "etag": "\"38e-sMEUo1Q6FWg+DQUKfbyy0sUNyOI\"",
    "mtime": "2026-10-12T09:22:26.990Z",
    "size": 910,
    "path": "../public/storefront/home/orbit-outer.svg"
  },
  "/storefront/home/orbit-top.svg": {
    "type": "image/svg+xml",
    "etag": "\"352-KhUbHAI/PeQbXEiVIlGivLdzO2I\"",
    "mtime": "2026-10-12T09:22:27.291Z",
    "size": 850,
    "path": "../public/storefront/home/orbit-top.svg"
  },
  "/storefront/home/referral-title.svg": {
    "type": "image/svg+xml",
    "etag": "\"13d7-DXxqBUqtX/5ww9wrfGi+0jEXufE\"",
    "mtime": "2026-10-12T09:22:26.364Z",
    "size": 5079,
    "path": "../public/storefront/home/referral-title.svg"
  },
  "/storefront/home/russian-flag.png": {
    "type": "image/png",
    "etag": "\"761-r91cky8g3FRT4LPkENKlls/YrOs\"",
    "mtime": "2026-10-12T09:22:23.850Z",
    "size": 1889,
    "path": "../public/storefront/home/russian-flag.png"
  },
  "/storefront/home/sample-payment.svg": {
    "type": "image/svg+xml",
    "etag": "\"288-Yvm5AeHaD7vaczgobdpIiL50fuc\"",
    "mtime": "2026-10-12T09:22:29.793Z",
    "size": 648,
    "path": "../public/storefront/home/sample-payment.svg"
  },
  "/storefront/home/sample-salon.svg": {
    "type": "image/svg+xml",
    "etag": "\"288-Yvm5AeHaD7vaczgobdpIiL50fuc\"",
    "mtime": "2026-10-12T09:22:27.925Z",
    "size": 648,
    "path": "../public/storefront/home/sample-salon.svg"
  },
  "/storefront/home/sample-reward.svg": {
    "type": "image/svg+xml",
    "etag": "\"288-Yvm5AeHaD7vaczgobdpIiL50fuc\"",
    "mtime": "2026-10-12T09:22:28.571Z",
    "size": 648,
    "path": "../public/storefront/home/sample-reward.svg"
  },
  "/storefront/home/sample-share.svg": {
    "type": "image/svg+xml",
    "etag": "\"288-Yvm5AeHaD7vaczgobdpIiL50fuc\"",
    "mtime": "2026-10-12T09:22:29.187Z",
    "size": 648,
    "path": "../public/storefront/home/sample-share.svg"
  },
  "/storefront/home/sample-track.svg": {
    "type": "image/svg+xml",
    "etag": "\"288-e0ht97f2mmdG8BRE+iIMCXPAPIs\"",
    "mtime": "2026-10-12T09:22:29.494Z",
    "size": 648,
    "path": "../public/storefront/home/sample-track.svg"
  },
  "/storefront/desktop/founder-mascot.webp": {
    "type": "image/webp",
    "etag": "\"d2384-ThfszuFn/rFLqY9Zfwnq7yUQnEo\"",
    "mtime": "2026-11-23T10:44:14.469Z",
    "size": 861060,
    "path": "../public/storefront/desktop/founder-mascot.webp"
  },
  "/storefront/products/cutter-ball.jpg": {
    "type": "image/jpeg",
    "etag": "\"24e8a-ObCt/wfHbyDNZnz2X9p1thsCFgs\"",
    "mtime": "2026-09-29T14:45:55.887Z",
    "size": 151178,
    "path": "../public/storefront/products/cutter-ball.jpg"
  },
  "/storefront/home/svetlana-hero.png": {
    "type": "image/png",
    "etag": "\"7cf7b-grXsiu3feouExCULlxK3sFpd6vQ\"",
    "mtime": "2026-10-12T09:22:24.565Z",
    "size": 511867,
    "path": "../public/storefront/home/svetlana-hero.png"
  },
  "/storefront/products/gel-modeliruyushchiy-201-30-ml.jpg": {
    "type": "image/jpeg",
    "etag": "\"281bd-MTs5yJVv7Jd8ofontLlNeYeYMQ0\"",
    "mtime": "2026-10-13T13:52:53.438Z",
    "size": 164285,
    "path": "../public/storefront/products/gel-modeliruyushchiy-201-30-ml.jpg"
  },
  "/storefront/products/gel-mousse-23.jpg": {
    "type": "image/jpeg",
    "etag": "\"18d5c-wYIemwidjw/yOpNwkwDyPSx6DXM\"",
    "mtime": "2026-09-29T14:45:55.888Z",
    "size": 101724,
    "path": "../public/storefront/products/gel-mousse-23.jpg"
  },
  "/storefront/products/gel-mousse-clear.jpg": {
    "type": "image/jpeg",
    "etag": "\"1b9f3-JIMXsBg8QbWgS/j3wBsHVo53kgc\"",
    "mtime": "2026-09-29T14:45:55.889Z",
    "size": 113139,
    "path": "../public/storefront/products/gel-mousse-clear.jpg"
  },
  "/storefront/products/gel-skorostnoy-011-30-ml.jpg": {
    "type": "image/jpeg",
    "etag": "\"28189-wm0yPSbPIRDMGNGNNxpbmcw/564\"",
    "mtime": "2026-10-13T13:52:51.952Z",
    "size": 164233,
    "path": "../public/storefront/products/gel-skorostnoy-011-30-ml.jpg"
  },
  "/storefront/products/gel-skorostnoy-021-shimmer-30-ml.jpg": {
    "type": "image/jpeg",
    "etag": "\"283d4-doOXt3lpQPP0XfRcJDH1nu0PgK0\"",
    "mtime": "2026-10-13T13:52:54.276Z",
    "size": 164820,
    "path": "../public/storefront/products/gel-skorostnoy-021-shimmer-30-ml.jpg"
  },
  "/storefront/products/gel-skorostnoy-111-30-ml.jpg": {
    "type": "image/jpeg",
    "etag": "\"270f7-UVYnUudMZGjrRcTry1wwQP8QgXw\"",
    "mtime": "2026-10-13T13:52:51.001Z",
    "size": 159991,
    "path": "../public/storefront/products/gel-skorostnoy-111-30-ml.jpg"
  },
  "/storefront/products/nozhnitsy-pro-pravsha.jpg": {
    "type": "image/jpeg",
    "etag": "\"43ac8-+QEh1h3lF8uxeYsE0sLxqJtKbuQ\"",
    "mtime": "2026-10-13T13:52:56.943Z",
    "size": 277192,
    "path": "../public/storefront/products/nozhnitsy-pro-pravsha.jpg"
  },
  "/storefront/products/official-sources.json": {
    "type": "application/json",
    "etag": "\"92c-MMxp9KaFrdE+uJh3Bgvdj10fPbI\"",
    "mtime": "2026-10-13T13:52:56.944Z",
    "size": 2348,
    "path": "../public/storefront/products/official-sources.json"
  },
  "/storefront/products/nozhnitsy-pro-levsha.jpg": {
    "type": "image/jpeg",
    "etag": "\"43187-0TuJMwWbPBaraO15EKYhuw5OQBs\"",
    "mtime": "2026-10-13T13:52:55.741Z",
    "size": 274823,
    "path": "../public/storefront/products/nozhnitsy-pro-levsha.jpg"
  },
  "/studio-assets/atelier/provenance.json": {
    "type": "application/json",
    "etag": "\"e9c-yP3ti4gBYBhFom+boJdZU/3oq7Q\"",
    "mtime": "2026-10-01T15:35:08.099Z",
    "size": 3740,
    "path": "../public/studio-assets/atelier/provenance.json"
  },
  "/storefront/products/speed-gel-002.jpg": {
    "type": "image/jpeg",
    "etag": "\"21b61-4Kr6XsX4H0888U6TvWtscS+de9U\"",
    "mtime": "2026-09-29T14:45:55.889Z",
    "size": 138081,
    "path": "../public/storefront/products/speed-gel-002.jpg"
  },
  "/studio-assets/atelier/studio-v3-provenance.json": {
    "type": "application/json",
    "etag": "\"9cb-JMYp3/Tk0k2T7tEuDJp5KA9GMcU\"",
    "mtime": "2026-10-01T16:10:31.572Z",
    "size": 2507,
    "path": "../public/studio-assets/atelier/studio-v3-provenance.json"
  },
  "/studio-assets/keri/CREDITS.txt": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"337-nB9rdEhRJmkJvCyrjeuEDsjkPEs\"",
    "mtime": "2026-10-01T12:49:22.738Z",
    "size": 823,
    "path": "../public/studio-assets/keri/CREDITS.txt"
  },
  "/studio-assets/keri/provenance.json": {
    "type": "application/json",
    "etag": "\"81e1-yrXm1x5vMomFc7RruPFzdNYKFJo\"",
    "mtime": "2026-10-01T12:44:10.859Z",
    "size": 33249,
    "path": "../public/studio-assets/keri/provenance.json"
  },
  "/studio-assets/keri/UPSTREAM-README.md": {
    "type": "text/markdown; charset=utf-8",
    "etag": "\"e35-glDGyhHVWhM3RTFriAmqWbu9J5g\"",
    "mtime": "2026-10-01T12:43:07.205Z",
    "size": 3637,
    "path": "../public/studio-assets/keri/UPSTREAM-README.md"
  },
  "/crm/pdf/fonts/FoxitDingbats.pfb": {
    "type": "application/x-font-type1",
    "etag": "\"7349-sofnTG9lKW2GnzeKndc6DIB7rAU\"",
    "mtime": "2026-12-25T12:10:33.642Z",
    "size": 29513,
    "path": "../public/crm/pdf/fonts/FoxitDingbats.pfb"
  },
  "/crm/pdf/fonts/FoxitFixed.pfb": {
    "type": "application/x-font-type1",
    "etag": "\"44bd-QkM0DLxkTzVSNaPxIypfgikP/oc\"",
    "mtime": "2026-12-25T12:10:33.643Z",
    "size": 17597,
    "path": "../public/crm/pdf/fonts/FoxitFixed.pfb"
  },
  "/crm/pdf/fonts/FoxitFixedBold.pfb": {
    "type": "application/x-font-type1",
    "etag": "\"4687-Fclwk/u3B+HgOWe2oP/bzGYGWUk\"",
    "mtime": "2026-12-25T12:10:33.646Z",
    "size": 18055,
    "path": "../public/crm/pdf/fonts/FoxitFixedBold.pfb"
  },
  "/crm/pdf/fonts/FoxitFixedBoldItalic.pfb": {
    "type": "application/x-font-type1",
    "etag": "\"4acf-vtPtw5KJJ67LNfSR2nvO7qwUsAc\"",
    "mtime": "2026-12-25T12:10:33.648Z",
    "size": 19151,
    "path": "../public/crm/pdf/fonts/FoxitFixedBoldItalic.pfb"
  },
  "/crm/pdf/fonts/FoxitFixedItalic.pfb": {
    "type": "application/x-font-type1",
    "etag": "\"493a-uQs/sY2kHfe0j3ucjdrQ+ePYbS0\"",
    "mtime": "2026-12-25T12:10:33.649Z",
    "size": 18746,
    "path": "../public/crm/pdf/fonts/FoxitFixedItalic.pfb"
  },
  "/crm/pdf/fonts/FoxitSerif.pfb": {
    "type": "application/x-font-type1",
    "etag": "\"4c0d-vk3dIqnv2+QpJK6hbazPPaJ+UYs\"",
    "mtime": "2026-12-25T12:10:33.651Z",
    "size": 19469,
    "path": "../public/crm/pdf/fonts/FoxitSerif.pfb"
  },
  "/crm/pdf/fonts/FoxitSerifBold.pfb": {
    "type": "application/x-font-type1",
    "etag": "\"4bc3-Al/uP7mObmXy58WNteNn2o8ladk\"",
    "mtime": "2026-12-25T12:10:33.653Z",
    "size": 19395,
    "path": "../public/crm/pdf/fonts/FoxitSerifBold.pfb"
  },
  "/crm/pdf/fonts/FoxitSerifBoldItalic.pfb": {
    "type": "application/x-font-type1",
    "etag": "\"50fd-tAL8enXsByR9y7TT773TRTjySyE\"",
    "mtime": "2026-12-25T12:10:33.655Z",
    "size": 20733,
    "path": "../public/crm/pdf/fonts/FoxitSerifBoldItalic.pfb"
  },
  "/crm/pdf/fonts/FoxitSerifItalic.pfb": {
    "type": "application/x-font-type1",
    "etag": "\"52eb-cHvqY3veSQcPXzQYWTsKeKk+m7g\"",
    "mtime": "2026-12-25T12:10:33.658Z",
    "size": 21227,
    "path": "../public/crm/pdf/fonts/FoxitSerifItalic.pfb"
  },
  "/crm/pdf/fonts/FoxitSymbol.pfb": {
    "type": "application/x-font-type1",
    "etag": "\"4159-jcFsbTmVOZrXyKk5UlrvCZjDH8Q\"",
    "mtime": "2026-12-25T12:10:33.659Z",
    "size": 16729,
    "path": "../public/crm/pdf/fonts/FoxitSymbol.pfb"
  },
  "/crm/pdf/fonts/LiberationSans-Bold.ttf": {
    "type": "font/ttf",
    "etag": "\"2175c-OalrdVavZzJjuDT+LhDz3qBlNpU\"",
    "mtime": "2026-12-25T12:10:34.242Z",
    "size": 137052,
    "path": "../public/crm/pdf/fonts/LiberationSans-Bold.ttf"
  },
  "/crm/pdf/fonts/LiberationSans-BoldItalic.ttf": {
    "type": "font/ttf",
    "etag": "\"20fd4-R7wziw9DkXMLUzCcorZ4dZsfIjA\"",
    "mtime": "2026-12-25T12:10:34.246Z",
    "size": 135124,
    "path": "../public/crm/pdf/fonts/LiberationSans-BoldItalic.ttf"
  },
  "/crm/pdf/fonts/LiberationSans-Italic.ttf": {
    "type": "font/ttf",
    "etag": "\"278f4-tIr/uW1I4neq4hqoDhj6QbEqvM8\"",
    "mtime": "2026-12-25T12:10:34.250Z",
    "size": 162036,
    "path": "../public/crm/pdf/fonts/LiberationSans-Italic.ttf"
  },
  "/crm/pdf/fonts/LiberationSans-Regular.ttf": {
    "type": "font/ttf",
    "etag": "\"220f8-6Lf6ZgV65B3D4DWYIR/LyndEtJU\"",
    "mtime": "2026-12-25T12:10:34.254Z",
    "size": 139512,
    "path": "../public/crm/pdf/fonts/LiberationSans-Regular.ttf"
  },
  "/crm/pdf/fonts/LICENSE_FOXIT": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"611-aJxTIwjaYB0QvrphtmcrDBbcO0g\"",
    "mtime": "2026-12-25T12:10:30.036Z",
    "size": 1553,
    "path": "../public/crm/pdf/fonts/LICENSE_FOXIT"
  },
  "/crm/pdf/fonts/LICENSE_LIBERATION": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"568a-5LL/9D+9iw8PKWjQ7WvvdE9NgbQ\"",
    "mtime": "2026-12-25T12:10:30.414Z",
    "size": 22154,
    "path": "../public/crm/pdf/fonts/LICENSE_LIBERATION"
  },
  "/crm/pdf/cmaps/78-EUC-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"964-yEpf4FuypeTlmTKdDrs+2P4ev98\"",
    "mtime": "2026-12-25T12:10:30.873Z",
    "size": 2404,
    "path": "../public/crm/pdf/cmaps/78-EUC-H.bcmap"
  },
  "/crm/pdf/cmaps/78-EUC-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"ad-Z43LqHICJhMxUDdPeEk8wJybjZ4\"",
    "mtime": "2026-12-25T12:10:30.919Z",
    "size": 173,
    "path": "../public/crm/pdf/cmaps/78-EUC-V.bcmap"
  },
  "/storefront/desktop/brand-5194.jpg": {
    "type": "image/jpeg",
    "etag": "\"23236c-BsXITevvBUMcQVlrxCLgmWtnHY0\"",
    "mtime": "2026-12-02T08:44:26.853Z",
    "size": 2302828,
    "path": "../public/storefront/desktop/brand-5194.jpg"
  },
  "/crm/pdf/cmaps/78-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"94b-53RJQnpdVBHJ2hwaZOHjrjYrvN8\"",
    "mtime": "2026-12-25T12:10:30.958Z",
    "size": 2379,
    "path": "../public/crm/pdf/cmaps/78-H.bcmap"
  },
  "/storefront/desktop/brand-4845.jpg": {
    "type": "image/jpeg",
    "etag": "\"2664cf-e16+nWGPyhhsLjlni4aOosIQI+Y\"",
    "mtime": "2026-12-02T08:44:26.836Z",
    "size": 2516175,
    "path": "../public/storefront/desktop/brand-4845.jpg"
  },
  "/crm/pdf/cmaps/78-RKSJ-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"95e-Xw8gKTKGXDjnsLBpJOQZx390voU\"",
    "mtime": "2026-12-25T12:10:31.001Z",
    "size": 2398,
    "path": "../public/crm/pdf/cmaps/78-RKSJ-H.bcmap"
  },
  "/crm/pdf/cmaps/78-RKSJ-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"ad-P6aDDj5cawzF0DQCz7ZxKgTAjTE\"",
    "mtime": "2026-12-25T12:10:31.038Z",
    "size": 173,
    "path": "../public/crm/pdf/cmaps/78-RKSJ-V.bcmap"
  },
  "/crm/pdf/cmaps/78-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"a9-xYpSG9+tb/4w4pJQWZKjlgM9A8M\"",
    "mtime": "2026-12-25T12:10:31.072Z",
    "size": 169,
    "path": "../public/crm/pdf/cmaps/78-V.bcmap"
  },
  "/crm/pdf/cmaps/78ms-RKSJ-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"a5b-7zffaF5HeXIrNPzAJrGWsiS/yhM\"",
    "mtime": "2026-12-25T12:10:31.103Z",
    "size": 2651,
    "path": "../public/crm/pdf/cmaps/78ms-RKSJ-H.bcmap"
  },
  "/crm/pdf/cmaps/78ms-RKSJ-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"122-J9RXCEkRB7LPZzws1YS/Ison5OQ\"",
    "mtime": "2026-12-25T12:10:31.136Z",
    "size": 290,
    "path": "../public/crm/pdf/cmaps/78ms-RKSJ-V.bcmap"
  },
  "/crm/pdf/cmaps/83pv-RKSJ-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"389-xEdPd9lL5m13G6aPGP8v1gajyCA\"",
    "mtime": "2026-12-25T12:10:31.162Z",
    "size": 905,
    "path": "../public/crm/pdf/cmaps/83pv-RKSJ-H.bcmap"
  },
  "/crm/pdf/cmaps/90ms-RKSJ-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"2d1-mUym1iMtkb4EfGjgh+CVHcyky6Q\"",
    "mtime": "2026-12-25T12:10:31.185Z",
    "size": 721,
    "path": "../public/crm/pdf/cmaps/90ms-RKSJ-H.bcmap"
  },
  "/crm/pdf/cmaps/90ms-RKSJ-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"122-xO2OC4L8Kf9hQMcuyKs6zDzQV48\"",
    "mtime": "2026-12-25T12:10:31.216Z",
    "size": 290,
    "path": "../public/crm/pdf/cmaps/90ms-RKSJ-V.bcmap"
  },
  "/crm/pdf/cmaps/90msp-RKSJ-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"2cb-0/AtZyTZyR0HftOFRckyHbpltiQ\"",
    "mtime": "2026-12-25T12:10:31.237Z",
    "size": 715,
    "path": "../public/crm/pdf/cmaps/90msp-RKSJ-H.bcmap"
  },
  "/crm/pdf/cmaps/90msp-RKSJ-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"123-3fwP2zQxTy1xFtcH+m27JLyb85A\"",
    "mtime": "2026-12-25T12:10:31.259Z",
    "size": 291,
    "path": "../public/crm/pdf/cmaps/90msp-RKSJ-V.bcmap"
  },
  "/storefront/home/svetlana-founder.png": {
    "type": "image/png",
    "etag": "\"af4b5-XwWAGsjm7EF4JnfVzg/ZIiTEfw4\"",
    "mtime": "2026-10-12T09:22:25.743Z",
    "size": 718005,
    "path": "../public/storefront/home/svetlana-founder.png"
  },
  "/crm/pdf/cmaps/90pv-RKSJ-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"3d6-diGKze2UstKfdHc15/tB8ZzuhOs\"",
    "mtime": "2026-12-25T12:10:31.283Z",
    "size": 982,
    "path": "../public/crm/pdf/cmaps/90pv-RKSJ-H.bcmap"
  },
  "/crm/pdf/cmaps/90pv-RKSJ-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"104-cpbTOfXB2EO4I0gvorOFfAVZ65M\"",
    "mtime": "2026-12-25T12:10:31.309Z",
    "size": 260,
    "path": "../public/crm/pdf/cmaps/90pv-RKSJ-V.bcmap"
  },
  "/crm/pdf/cmaps/Add-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"973-zVXsPVYnuAUF19vqQz5XAvjAUmA\"",
    "mtime": "2026-12-25T12:10:31.339Z",
    "size": 2419,
    "path": "../public/crm/pdf/cmaps/Add-H.bcmap"
  },
  "/crm/pdf/cmaps/Add-RKSJ-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"96d-mhfCaN7Ph23DXF8gxmDuY1Y/pSM\"",
    "mtime": "2026-12-25T12:10:31.363Z",
    "size": 2413,
    "path": "../public/crm/pdf/cmaps/Add-RKSJ-H.bcmap"
  },
  "/crm/pdf/cmaps/Add-RKSJ-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"11f-Dk7xHtf05e07LjLyZ/TD+0NZ0I4\"",
    "mtime": "2026-12-25T12:10:31.398Z",
    "size": 287,
    "path": "../public/crm/pdf/cmaps/Add-RKSJ-V.bcmap"
  },
  "/crm/pdf/cmaps/Add-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"11a-Asp7gLUHZA35mOm19tJbNGCC2ME\"",
    "mtime": "2026-12-25T12:10:31.419Z",
    "size": 282,
    "path": "../public/crm/pdf/cmaps/Add-V.bcmap"
  },
  "/crm/pdf/cmaps/Adobe-CNS1-0.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"13d-JBzM/IW1756kYY+UpjQeAtGwO5g\"",
    "mtime": "2026-12-25T12:10:31.438Z",
    "size": 317,
    "path": "../public/crm/pdf/cmaps/Adobe-CNS1-0.bcmap"
  },
  "/crm/pdf/cmaps/Adobe-CNS1-1.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"173-83tbaBmGkMgnAyLaoOpSIiWkYSc\"",
    "mtime": "2026-12-25T12:10:31.456Z",
    "size": 371,
    "path": "../public/crm/pdf/cmaps/Adobe-CNS1-1.bcmap"
  },
  "/crm/pdf/cmaps/Adobe-CNS1-2.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"178-pWi+5xsS7E55ovplxOufhlxQWl4\"",
    "mtime": "2026-12-25T12:10:31.476Z",
    "size": 376,
    "path": "../public/crm/pdf/cmaps/Adobe-CNS1-2.bcmap"
  },
  "/crm/pdf/cmaps/Adobe-CNS1-3.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"191-71Z7WCVOA4N9RuH9/0/qXM4xinQ\"",
    "mtime": "2026-12-25T12:10:31.491Z",
    "size": 401,
    "path": "../public/crm/pdf/cmaps/Adobe-CNS1-3.bcmap"
  },
  "/crm/pdf/cmaps/Adobe-CNS1-4.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"195-X4H0eCpfmWZJ3DGMFYeudyiv0Qs\"",
    "mtime": "2026-12-25T12:10:31.509Z",
    "size": 405,
    "path": "../public/crm/pdf/cmaps/Adobe-CNS1-4.bcmap"
  },
  "/crm/pdf/cmaps/Adobe-CNS1-5.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"196-t9586kFXXHkzz/25F60fkY33bHA\"",
    "mtime": "2026-12-25T12:10:31.527Z",
    "size": 406,
    "path": "../public/crm/pdf/cmaps/Adobe-CNS1-5.bcmap"
  },
  "/crm/pdf/cmaps/Adobe-CNS1-6.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"196-TqouxUjffNvezi7sIn/bnUyy8oE\"",
    "mtime": "2026-12-25T12:10:31.548Z",
    "size": 406,
    "path": "../public/crm/pdf/cmaps/Adobe-CNS1-6.bcmap"
  },
  "/crm/pdf/cmaps/Adobe-CNS1-UCS2.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"a0e9-vulx0EyuedeRpSvw09Xi6d6x0cg\"",
    "mtime": "2026-12-25T12:10:31.574Z",
    "size": 41193,
    "path": "../public/crm/pdf/cmaps/Adobe-CNS1-UCS2.bcmap"
  },
  "/crm/pdf/cmaps/Adobe-GB1-0.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"d9-hu3xRQgNL+26LwoLCrG8GNmlr1U\"",
    "mtime": "2026-12-25T12:10:31.598Z",
    "size": 217,
    "path": "../public/crm/pdf/cmaps/Adobe-GB1-0.bcmap"
  },
  "/crm/pdf/cmaps/Adobe-GB1-1.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"fa-g8wo79XneLnTeJj5sQC1ArxELcM\"",
    "mtime": "2026-12-25T12:10:31.616Z",
    "size": 250,
    "path": "../public/crm/pdf/cmaps/Adobe-GB1-1.bcmap"
  },
  "/crm/pdf/cmaps/Adobe-GB1-2.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"1d1-o84BMq9UFz0wpDMDFLxM8nP8Kcg\"",
    "mtime": "2026-12-25T12:10:31.632Z",
    "size": 465,
    "path": "../public/crm/pdf/cmaps/Adobe-GB1-2.bcmap"
  },
  "/crm/pdf/cmaps/Adobe-GB1-3.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"1d6-x7bPvqxoEBB3HQItMZkTx5hBbXU\"",
    "mtime": "2026-12-25T12:10:31.648Z",
    "size": 470,
    "path": "../public/crm/pdf/cmaps/Adobe-GB1-3.bcmap"
  },
  "/crm/pdf/cmaps/Adobe-GB1-4.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"259-zuMAe7Qe0bvn/SLwVMD7A2qSyM8\"",
    "mtime": "2026-12-25T12:10:31.730Z",
    "size": 601,
    "path": "../public/crm/pdf/cmaps/Adobe-GB1-4.bcmap"
  },
  "/crm/pdf/cmaps/Adobe-GB1-5.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"271-p9lEB4TXc1B+PYPQv5P6jZOjKJ8\"",
    "mtime": "2026-12-25T12:10:31.748Z",
    "size": 625,
    "path": "../public/crm/pdf/cmaps/Adobe-GB1-5.bcmap"
  },
  "/crm/pdf/cmaps/Adobe-GB1-UCS2.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"84b6-IzZmJO+mdOJJOhi/a24sFpKdaNM\"",
    "mtime": "2026-12-25T12:10:31.767Z",
    "size": 33974,
    "path": "../public/crm/pdf/cmaps/Adobe-GB1-UCS2.bcmap"
  },
  "/crm/pdf/cmaps/Adobe-Japan1-0.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"e1-zltJToCcMGIZaBadAdETbzrRzjw\"",
    "mtime": "2026-12-25T12:10:31.784Z",
    "size": 225,
    "path": "../public/crm/pdf/cmaps/Adobe-Japan1-0.bcmap"
  },
  "/crm/pdf/cmaps/Adobe-Japan1-1.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"e2-p2ayl0WjCqMxbK/HPYhMJxzBL/Q\"",
    "mtime": "2026-12-25T12:10:31.802Z",
    "size": 226,
    "path": "../public/crm/pdf/cmaps/Adobe-Japan1-1.bcmap"
  },
  "/crm/pdf/cmaps/Adobe-Japan1-2.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"e9-eMTobP+KocLyvBiq+DCVqW8LylA\"",
    "mtime": "2026-12-25T12:10:31.826Z",
    "size": 233,
    "path": "../public/crm/pdf/cmaps/Adobe-Japan1-2.bcmap"
  },
  "/crm/pdf/cmaps/Adobe-Japan1-3.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"f2-W1INLPN+IbCEvJ5qIdAGxT5OVS4\"",
    "mtime": "2026-12-25T12:10:31.839Z",
    "size": 242,
    "path": "../public/crm/pdf/cmaps/Adobe-Japan1-3.bcmap"
  },
  "/crm/pdf/cmaps/Adobe-Japan1-4.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"151-QTbJAvRxXtGLiyOQll02IdL9oEg\"",
    "mtime": "2026-12-25T12:10:31.882Z",
    "size": 337,
    "path": "../public/crm/pdf/cmaps/Adobe-Japan1-4.bcmap"
  },
  "/crm/pdf/cmaps/Adobe-Japan1-5.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"1ae-OJcP1Bahw+9PqiUAklQ0difSSWQ\"",
    "mtime": "2026-12-25T12:10:31.935Z",
    "size": 430,
    "path": "../public/crm/pdf/cmaps/Adobe-Japan1-5.bcmap"
  },
  "/crm/pdf/cmaps/Adobe-Japan1-6.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"1e5-37p6slG1rAfXZIxOgegI6glleMk\"",
    "mtime": "2026-12-25T12:10:31.964Z",
    "size": 485,
    "path": "../public/crm/pdf/cmaps/Adobe-Japan1-6.bcmap"
  },
  "/storefront/desktop/brand-5277.jpg": {
    "type": "image/jpeg",
    "etag": "\"302302-37AY5FJ7EMSzsYeNKmKGKWx9HLw\"",
    "mtime": "2026-12-02T08:44:26.870Z",
    "size": 3154690,
    "path": "../public/storefront/desktop/brand-5277.jpg"
  },
  "/crm/pdf/cmaps/Adobe-Japan1-UCS2.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"9ff7-2ZwNkIuAda+mmqPFeak5OxOyndk\"",
    "mtime": "2026-12-25T12:10:31.993Z",
    "size": 40951,
    "path": "../public/crm/pdf/cmaps/Adobe-Japan1-UCS2.bcmap"
  },
  "/crm/pdf/cmaps/Adobe-Korea1-1.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"182-6beDljFgOAzP4z+h3N2cebHPKTQ\"",
    "mtime": "2026-12-25T12:10:32.043Z",
    "size": 386,
    "path": "../public/crm/pdf/cmaps/Adobe-Korea1-1.bcmap"
  },
  "/crm/pdf/cmaps/Adobe-Korea1-0.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"f1-yo4XdM3ShZugNB5EdNB9b7L5OVs\"",
    "mtime": "2026-12-25T12:10:32.010Z",
    "size": 241,
    "path": "../public/crm/pdf/cmaps/Adobe-Korea1-0.bcmap"
  },
  "/crm/pdf/cmaps/Adobe-Korea1-2.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"187-C41/2EjePvqG+VjG4c9a7Om/G/Q\"",
    "mtime": "2026-12-25T12:10:32.058Z",
    "size": 391,
    "path": "../public/crm/pdf/cmaps/Adobe-Korea1-2.bcmap"
  },
  "/crm/pdf/cmaps/Adobe-Korea1-UCS2.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"5afd-FeTgfJaJGiuyd4td+N0KEx7e7VI\"",
    "mtime": "2026-12-25T12:10:32.076Z",
    "size": 23293,
    "path": "../public/crm/pdf/cmaps/Adobe-Korea1-UCS2.bcmap"
  },
  "/crm/pdf/cmaps/B5-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"43e-dx1xFTv2UtETS31lvrivxgyDX/Y\"",
    "mtime": "2026-12-25T12:10:32.089Z",
    "size": 1086,
    "path": "../public/crm/pdf/cmaps/B5-H.bcmap"
  },
  "/crm/pdf/cmaps/B5-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"8e-38c2LBV8JGUXYeUhbvDEarp5VIg\"",
    "mtime": "2026-12-25T12:10:32.105Z",
    "size": 142,
    "path": "../public/crm/pdf/cmaps/B5-V.bcmap"
  },
  "/crm/pdf/cmaps/B5pc-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"90-8Srm7SMgE2lZQg4osbk3ABzdTws\"",
    "mtime": "2026-12-25T12:10:32.132Z",
    "size": 144,
    "path": "../public/crm/pdf/cmaps/B5pc-V.bcmap"
  },
  "/crm/pdf/cmaps/B5pc-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"44b-KdX9QdyPxPGbWZSbmn9BDWP0870\"",
    "mtime": "2026-12-25T12:10:32.120Z",
    "size": 1099,
    "path": "../public/crm/pdf/cmaps/B5pc-H.bcmap"
  },
  "/crm/pdf/cmaps/CNS-EUC-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"6f4-HaeOtSeBMwFIyVzPZMeO3SByqZE\"",
    "mtime": "2026-12-25T12:10:32.149Z",
    "size": 1780,
    "path": "../public/crm/pdf/cmaps/CNS-EUC-H.bcmap"
  },
  "/crm/pdf/cmaps/CNS-EUC-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"780-iV/gOSWNrgDXqM6pOzsH15RUPS0\"",
    "mtime": "2026-12-25T12:10:32.160Z",
    "size": 1920,
    "path": "../public/crm/pdf/cmaps/CNS-EUC-V.bcmap"
  },
  "/crm/pdf/cmaps/CNS1-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"2c2-B/Qisoyk/t8s3GzN9VHq7K5A9gs\"",
    "mtime": "2026-12-25T12:10:32.167Z",
    "size": 706,
    "path": "../public/crm/pdf/cmaps/CNS1-H.bcmap"
  },
  "/crm/pdf/cmaps/CNS1-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"8f-dFW9kuGh8yv9LLW4Drk4qmZfa4o\"",
    "mtime": "2026-12-25T12:10:32.176Z",
    "size": 143,
    "path": "../public/crm/pdf/cmaps/CNS1-V.bcmap"
  },
  "/crm/pdf/cmaps/CNS2-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"1f8-BXCoGGMRu6StIWJQ+AVGEiDUHQo\"",
    "mtime": "2026-12-25T12:10:32.185Z",
    "size": 504,
    "path": "../public/crm/pdf/cmaps/CNS2-H.bcmap"
  },
  "/crm/pdf/cmaps/CNS2-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"5d-wIcMP62DSeM5H/fNop0fOpF+J/E\"",
    "mtime": "2026-12-25T12:10:32.194Z",
    "size": 93,
    "path": "../public/crm/pdf/cmaps/CNS2-V.bcmap"
  },
  "/crm/pdf/cmaps/ETen-B5-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"465-nDtwcA164rjEzG9ljNyY9OZbO+Q\"",
    "mtime": "2026-12-25T12:10:32.201Z",
    "size": 1125,
    "path": "../public/crm/pdf/cmaps/ETen-B5-H.bcmap"
  },
  "/crm/pdf/cmaps/ETen-B5-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"9e-W2N/obIDdU2YRjBTs4ovaUzeSZs\"",
    "mtime": "2026-12-25T12:10:32.210Z",
    "size": 158,
    "path": "../public/crm/pdf/cmaps/ETen-B5-V.bcmap"
  },
  "/crm/pdf/cmaps/ETenms-B5-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"65-EgfJMSla1fV6QwMX1QFPtm0Oq30\"",
    "mtime": "2026-12-25T12:10:32.222Z",
    "size": 101,
    "path": "../public/crm/pdf/cmaps/ETenms-B5-H.bcmap"
  },
  "/crm/pdf/cmaps/ETenms-B5-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"ac-YxxYp/eoCU1EqFjSZIWrZbSZtZs\"",
    "mtime": "2026-12-25T12:10:32.230Z",
    "size": 172,
    "path": "../public/crm/pdf/cmaps/ETenms-B5-V.bcmap"
  },
  "/crm/pdf/cmaps/ETHK-B5-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"114a-IlIFrTqtWJZ/ryOiUEcxq+vG3Mw\"",
    "mtime": "2026-12-25T12:10:32.242Z",
    "size": 4426,
    "path": "../public/crm/pdf/cmaps/ETHK-B5-H.bcmap"
  },
  "/crm/pdf/cmaps/ETHK-B5-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"9e-A+Nef8G3VJXfVVmj9xxfDL0VF7o\"",
    "mtime": "2026-12-25T12:10:32.249Z",
    "size": 158,
    "path": "../public/crm/pdf/cmaps/ETHK-B5-V.bcmap"
  },
  "/crm/pdf/cmaps/EUC-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"242-+IcptqQTrhNluvtdyAdrRlqh+4c\"",
    "mtime": "2026-12-25T12:10:32.258Z",
    "size": 578,
    "path": "../public/crm/pdf/cmaps/EUC-H.bcmap"
  },
  "/crm/pdf/cmaps/EUC-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"aa-xHxC2QmcrxRHSY5X/ByPPH/0F7M\"",
    "mtime": "2026-12-25T12:10:32.266Z",
    "size": 170,
    "path": "../public/crm/pdf/cmaps/EUC-V.bcmap"
  },
  "/crm/pdf/cmaps/Ext-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"9e8-S2on4RJbsRv5/Y/pxTdfd4HJUgQ\"",
    "mtime": "2026-12-25T12:10:32.273Z",
    "size": 2536,
    "path": "../public/crm/pdf/cmaps/Ext-H.bcmap"
  },
  "/crm/pdf/cmaps/Ext-RKSJ-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"9ee-4cJWOm14WqXjDeQjkR0Xn+eeyVc\"",
    "mtime": "2026-12-25T12:10:32.280Z",
    "size": 2542,
    "path": "../public/crm/pdf/cmaps/Ext-RKSJ-H.bcmap"
  },
  "/crm/pdf/cmaps/Ext-RKSJ-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"da-VENZGCNze6mJk1N8TU6K9wo3yS4\"",
    "mtime": "2026-12-25T12:10:32.291Z",
    "size": 218,
    "path": "../public/crm/pdf/cmaps/Ext-RKSJ-V.bcmap"
  },
  "/crm/pdf/cmaps/Ext-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"d7-DYinUXeD8lzh7uCCpe0SsPlgYcI\"",
    "mtime": "2026-12-25T12:10:32.302Z",
    "size": 215,
    "path": "../public/crm/pdf/cmaps/Ext-V.bcmap"
  },
  "/crm/pdf/cmaps/GB-EUC-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"225-QjHqsilouqKepOb9xCeLc3Bnp9o\"",
    "mtime": "2026-12-25T12:10:32.310Z",
    "size": 549,
    "path": "../public/crm/pdf/cmaps/GB-EUC-H.bcmap"
  },
  "/crm/pdf/cmaps/GB-EUC-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"b3-fSaHMrMAQx/O0TUbS/0StRKZKD4\"",
    "mtime": "2026-12-25T12:10:32.320Z",
    "size": 179,
    "path": "../public/crm/pdf/cmaps/GB-EUC-V.bcmap"
  },
  "/crm/pdf/cmaps/GB-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"210-PxwqaL3RNUHmos1qejk1gelETh4\"",
    "mtime": "2026-12-25T12:10:32.328Z",
    "size": 528,
    "path": "../public/crm/pdf/cmaps/GB-H.bcmap"
  },
  "/crm/pdf/cmaps/GB-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"af-twR3qXOHCfY5rfa8IOgTY+/MntA\"",
    "mtime": "2026-12-25T12:10:32.335Z",
    "size": 175,
    "path": "../public/crm/pdf/cmaps/GB-V.bcmap"
  },
  "/crm/pdf/cmaps/GBK-EUC-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"3964-CJhrNwrCe2DPjNcCPJ5J9reEtSs\"",
    "mtime": "2026-12-25T12:10:32.343Z",
    "size": 14692,
    "path": "../public/crm/pdf/cmaps/GBK-EUC-H.bcmap"
  },
  "/crm/pdf/cmaps/GBK-EUC-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"b4-Tw4M//r6IbMPeiXlFhc4+vLiZf4\"",
    "mtime": "2026-12-25T12:10:32.349Z",
    "size": 180,
    "path": "../public/crm/pdf/cmaps/GBK-EUC-V.bcmap"
  },
  "/crm/pdf/cmaps/GBK2K-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"4cce-o2BSuLXX3B3eK3IUN9aryQ7Hzv4\"",
    "mtime": "2026-12-25T12:10:32.357Z",
    "size": 19662,
    "path": "../public/crm/pdf/cmaps/GBK2K-H.bcmap"
  },
  "/crm/pdf/cmaps/GBK2K-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"db-0ntpFrfeGZNGTl8zgi8Xb9yOlJ8\"",
    "mtime": "2026-12-25T12:10:32.364Z",
    "size": 219,
    "path": "../public/crm/pdf/cmaps/GBK2K-V.bcmap"
  },
  "/crm/pdf/cmaps/GBKp-EUC-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"395e-qHhaREA/EwCX7pojw5I9WvJSrFE\"",
    "mtime": "2026-12-25T12:10:32.376Z",
    "size": 14686,
    "path": "../public/crm/pdf/cmaps/GBKp-EUC-H.bcmap"
  },
  "/crm/pdf/cmaps/GBKp-EUC-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"b5-cX9tZYUYS/67iU5ZhoiGq488OPE\"",
    "mtime": "2026-12-25T12:10:32.382Z",
    "size": 181,
    "path": "../public/crm/pdf/cmaps/GBKp-EUC-V.bcmap"
  },
  "/crm/pdf/cmaps/GBpc-EUC-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"22d-XDTvp8yk4vZS+B9EmP30HbG3seY\"",
    "mtime": "2026-12-25T12:10:32.389Z",
    "size": 557,
    "path": "../public/crm/pdf/cmaps/GBpc-EUC-H.bcmap"
  },
  "/crm/pdf/cmaps/GBT-EUC-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"1c7a-4t2kSJakH0+oF8U5fxeJR2O3Yj4\"",
    "mtime": "2026-12-25T12:10:32.409Z",
    "size": 7290,
    "path": "../public/crm/pdf/cmaps/GBT-EUC-H.bcmap"
  },
  "/crm/pdf/cmaps/GBpc-EUC-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"b5-NgBKa+2uDt+upiCn2PYc+4dflkA\"",
    "mtime": "2026-12-25T12:10:32.397Z",
    "size": 181,
    "path": "../public/crm/pdf/cmaps/GBpc-EUC-V.bcmap"
  },
  "/crm/pdf/cmaps/GBT-EUC-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"b4-nW71+ileMAXWIJBHVNfMFhBL6Qg\"",
    "mtime": "2026-12-25T12:10:32.415Z",
    "size": 180,
    "path": "../public/crm/pdf/cmaps/GBT-EUC-V.bcmap"
  },
  "/crm/pdf/cmaps/GBT-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"1c65-YlCLvCK803leSvLH+jz93HE2eBM\"",
    "mtime": "2026-12-25T12:10:32.423Z",
    "size": 7269,
    "path": "../public/crm/pdf/cmaps/GBT-H.bcmap"
  },
  "/studio-assets/atelier/studio-v2.png": {
    "type": "image/png",
    "etag": "\"234293-3qO+7pMJV29XvxkvbcKWzBIoQ9E\"",
    "mtime": "2026-10-01T15:14:52.132Z",
    "size": 2310803,
    "path": "../public/studio-assets/atelier/studio-v2.png"
  },
  "/crm/pdf/cmaps/GBT-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"b0-Lwk24L1DYvfG+MK1ZkLWSDNmzRE\"",
    "mtime": "2026-12-25T12:10:32.428Z",
    "size": 176,
    "path": "../public/crm/pdf/cmaps/GBT-V.bcmap"
  },
  "/crm/pdf/cmaps/GBTpc-EUC-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"1c82-OI63a1OwCNkN/mjB4yiDFLIcPNw\"",
    "mtime": "2026-12-25T12:10:32.436Z",
    "size": 7298,
    "path": "../public/crm/pdf/cmaps/GBTpc-EUC-H.bcmap"
  },
  "/studio-assets/atelier/studio-v3.png": {
    "type": "image/png",
    "etag": "\"20e55a-E08osnFirDpDKhWsJE6ha90UOdg\"",
    "mtime": "2026-10-01T16:08:26.532Z",
    "size": 2155866,
    "path": "../public/studio-assets/atelier/studio-v3.png"
  },
  "/crm/pdf/cmaps/GBTpc-EUC-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"b6-zhJfUgl8cfyDYxV3l3rCZ7iQHHg\"",
    "mtime": "2026-12-25T12:10:32.442Z",
    "size": 182,
    "path": "../public/crm/pdf/cmaps/GBTpc-EUC-V.bcmap"
  },
  "/crm/pdf/cmaps/H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"229-FJwIwOrcQF9rpkrayTKf2zANEas\"",
    "mtime": "2026-12-25T12:10:32.447Z",
    "size": 553,
    "path": "../public/crm/pdf/cmaps/H.bcmap"
  },
  "/crm/pdf/cmaps/Hankaku.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"84-38L2Nd1mYC+ZeK4/5yaVoC5RKmo\"",
    "mtime": "2026-12-25T12:10:32.456Z",
    "size": 132,
    "path": "../public/crm/pdf/cmaps/Hankaku.bcmap"
  },
  "/crm/pdf/cmaps/HKdla-B5-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"a5e-V7oCz0OOuojSBxvZnRvrgWtDi54\"",
    "mtime": "2026-12-25T12:10:32.471Z",
    "size": 2654,
    "path": "../public/crm/pdf/cmaps/HKdla-B5-H.bcmap"
  },
  "/crm/pdf/cmaps/Hiragana.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"7c-EOeg8gzeiGWh3TCGqJ8uluMw0aY\"",
    "mtime": "2026-12-25T12:10:32.461Z",
    "size": 124,
    "path": "../public/crm/pdf/cmaps/Hiragana.bcmap"
  },
  "/crm/pdf/cmaps/HKdla-B5-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"94-A15AZFWd1WzrDwbDrBwudmrv/mI\"",
    "mtime": "2026-12-25T12:10:32.476Z",
    "size": 148,
    "path": "../public/crm/pdf/cmaps/HKdla-B5-V.bcmap"
  },
  "/crm/pdf/cmaps/HKdlb-B5-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"96e-K+d+pPTNijOP9wB9MUdzWC9WXvo\"",
    "mtime": "2026-12-25T12:10:32.489Z",
    "size": 2414,
    "path": "../public/crm/pdf/cmaps/HKdlb-B5-H.bcmap"
  },
  "/crm/pdf/cmaps/HKdlb-B5-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"94-PceRADBPguxVm3DRIBAPbr5qtcA\"",
    "mtime": "2026-12-25T12:10:32.497Z",
    "size": 148,
    "path": "../public/crm/pdf/cmaps/HKdlb-B5-V.bcmap"
  },
  "/crm/pdf/cmaps/HKgccs-B5-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"8f4-26oQJiIjcPpuMnXJjjvbXvPTdwk\"",
    "mtime": "2026-12-25T12:10:32.504Z",
    "size": 2292,
    "path": "../public/crm/pdf/cmaps/HKgccs-B5-H.bcmap"
  },
  "/crm/pdf/cmaps/HKgccs-B5-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"95-byJ4SZDrFovPkZLn423hjgiSffs\"",
    "mtime": "2026-12-25T12:10:32.510Z",
    "size": 149,
    "path": "../public/crm/pdf/cmaps/HKgccs-B5-V.bcmap"
  },
  "/crm/pdf/cmaps/HKm314-B5-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"6ec-y/tlqwyuaQ52eaF2neUh6iD7ZgI\"",
    "mtime": "2026-12-25T12:10:32.516Z",
    "size": 1772,
    "path": "../public/crm/pdf/cmaps/HKm314-B5-H.bcmap"
  },
  "/crm/pdf/cmaps/HKm314-B5-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"95-PvX3416//mjeqOp1fNzqxbgVE3I\"",
    "mtime": "2026-12-25T12:10:32.522Z",
    "size": 149,
    "path": "../public/crm/pdf/cmaps/HKm314-B5-V.bcmap"
  },
  "/crm/pdf/cmaps/HKm471-B5-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"87b-p18uMuVJXUbhSx0HrBJLP8Z17xo\"",
    "mtime": "2026-12-25T12:10:32.530Z",
    "size": 2171,
    "path": "../public/crm/pdf/cmaps/HKm471-B5-H.bcmap"
  },
  "/crm/pdf/cmaps/HKm471-B5-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"95-Km8sxNEF9GRDIYfa7/e4EEDAk+Q\"",
    "mtime": "2026-12-25T12:10:32.536Z",
    "size": 149,
    "path": "../public/crm/pdf/cmaps/HKm471-B5-V.bcmap"
  },
  "/crm/pdf/cmaps/HKscs-B5-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"1155-RfF5Pncd4DCviZOO7SP/9Mfayjo\"",
    "mtime": "2026-12-25T12:10:32.542Z",
    "size": 4437,
    "path": "../public/crm/pdf/cmaps/HKscs-B5-H.bcmap"
  },
  "/crm/pdf/cmaps/HKscs-B5-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"9f-+ls6Hws6tr1hT4o5yauAsgParfU\"",
    "mtime": "2026-12-25T12:10:32.549Z",
    "size": 159,
    "path": "../public/crm/pdf/cmaps/HKscs-B5-V.bcmap"
  },
  "/crm/pdf/cmaps/Katakana.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"64-2hAK0A8qm6GWiSv7TWZE7IKKT88\"",
    "mtime": "2026-12-25T12:10:32.558Z",
    "size": 100,
    "path": "../public/crm/pdf/cmaps/Katakana.bcmap"
  },
  "/crm/pdf/cmaps/KSC-EUC-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"738-vDSTZ7tgsGr1/e7sBQR/WWrHGrM\"",
    "mtime": "2026-12-25T12:10:32.564Z",
    "size": 1848,
    "path": "../public/crm/pdf/cmaps/KSC-EUC-H.bcmap"
  },
  "/crm/pdf/cmaps/KSC-EUC-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"a4-RSndrHjJMdY0EbYGGwr3QLTETKU\"",
    "mtime": "2026-12-25T12:10:32.570Z",
    "size": 164,
    "path": "../public/crm/pdf/cmaps/KSC-EUC-V.bcmap"
  },
  "/crm/pdf/cmaps/KSC-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"727-QuFfvOcL3sT3u1ssvQKw79i8Zfw\"",
    "mtime": "2026-12-25T12:10:32.578Z",
    "size": 1831,
    "path": "../public/crm/pdf/cmaps/KSC-H.bcmap"
  },
  "/crm/pdf/cmaps/KSC-Johab-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"4197-NYWszG5pV+2lUwI5P9nDpWPbbLs\"",
    "mtime": "2026-12-25T12:10:32.585Z",
    "size": 16791,
    "path": "../public/crm/pdf/cmaps/KSC-Johab-H.bcmap"
  },
  "/crm/pdf/cmaps/KSC-Johab-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"a6-5ot3Cze1kYhMRZ1s47tDvEVWVHs\"",
    "mtime": "2026-12-25T12:10:32.593Z",
    "size": 166,
    "path": "../public/crm/pdf/cmaps/KSC-Johab-V.bcmap"
  },
  "/crm/pdf/cmaps/KSC-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"a0-IrCX/TdsIeQKD5OSlhvnSswxY0M\"",
    "mtime": "2026-12-25T12:10:32.598Z",
    "size": 160,
    "path": "../public/crm/pdf/cmaps/KSC-V.bcmap"
  },
  "/crm/pdf/cmaps/KSCms-UHC-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"ae3-Tg7QF6KkHue/bqzw9+a0CuYNIj0\"",
    "mtime": "2026-12-25T12:10:32.606Z",
    "size": 2787,
    "path": "../public/crm/pdf/cmaps/KSCms-UHC-H.bcmap"
  },
  "/crm/pdf/cmaps/KSCms-UHC-HW-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"ae5-1BA0Gxmm8F4MIOpKGncHijCEBE4\"",
    "mtime": "2026-12-25T12:10:32.611Z",
    "size": 2789,
    "path": "../public/crm/pdf/cmaps/KSCms-UHC-HW-H.bcmap"
  },
  "/crm/pdf/cmaps/KSCms-UHC-HW-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"a9-bP6zb0knAq71zlt2cTQikQELKeE\"",
    "mtime": "2026-12-25T12:10:32.616Z",
    "size": 169,
    "path": "../public/crm/pdf/cmaps/KSCms-UHC-HW-V.bcmap"
  },
  "/crm/pdf/cmaps/KSCms-UHC-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"a6-PefFxwzxcv9WCmLV3+hKkza09a0\"",
    "mtime": "2026-12-25T12:10:32.623Z",
    "size": 166,
    "path": "../public/crm/pdf/cmaps/KSCms-UHC-V.bcmap"
  },
  "/crm/pdf/cmaps/KSCpc-EUC-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"7e8-NwX9NiERen5aN3LDhJxdaWIO8I8\"",
    "mtime": "2026-12-25T12:10:32.634Z",
    "size": 2024,
    "path": "../public/crm/pdf/cmaps/KSCpc-EUC-H.bcmap"
  },
  "/crm/pdf/cmaps/KSCpc-EUC-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"a6-HToRkyxEpfqPoi79K9Pbp9uaLI4\"",
    "mtime": "2026-12-25T12:10:32.640Z",
    "size": 166,
    "path": "../public/crm/pdf/cmaps/KSCpc-EUC-V.bcmap"
  },
  "/crm/pdf/cmaps/LICENSE": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"820-GvtZkfzg1gEQtQkraL+f92sMc/Y\"",
    "mtime": "2026-12-25T12:10:29.082Z",
    "size": 2080,
    "path": "../public/crm/pdf/cmaps/LICENSE"
  },
  "/crm/pdf/cmaps/NWP-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"acd-fQ9RxS16lr8onQxkVNfp3M8AnBU\"",
    "mtime": "2026-12-25T12:10:32.646Z",
    "size": 2765,
    "path": "../public/crm/pdf/cmaps/NWP-H.bcmap"
  },
  "/crm/pdf/cmaps/NWP-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"fc-iRqGbFK0bnUmEjeZqCnbJKxs2k8\"",
    "mtime": "2026-12-25T12:10:32.652Z",
    "size": 252,
    "path": "../public/crm/pdf/cmaps/NWP-V.bcmap"
  },
  "/crm/pdf/cmaps/RKSJ-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"216-pPfVzdE9MAjMQtgvaWctnlCp1bM\"",
    "mtime": "2026-12-25T12:10:32.659Z",
    "size": 534,
    "path": "../public/crm/pdf/cmaps/RKSJ-H.bcmap"
  },
  "/crm/pdf/cmaps/RKSJ-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"aa-Fq5CpG5+uSygSP4kZJtmjFEDtLI\"",
    "mtime": "2026-12-25T12:10:32.662Z",
    "size": 170,
    "path": "../public/crm/pdf/cmaps/RKSJ-V.bcmap"
  },
  "/crm/pdf/cmaps/Roman.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"60-V1V4HH6cUMyBkkJthzOlBjgrX90\"",
    "mtime": "2026-12-25T12:10:32.668Z",
    "size": 96,
    "path": "../public/crm/pdf/cmaps/Roman.bcmap"
  },
  "/crm/pdf/cmaps/UniCNS-UCS2-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"bc98-fyiblMZDt8xD1JNgeBQ6I0fKD8E\"",
    "mtime": "2026-12-25T12:10:32.676Z",
    "size": 48280,
    "path": "../public/crm/pdf/cmaps/UniCNS-UCS2-H.bcmap"
  },
  "/crm/pdf/cmaps/UniCNS-UCS2-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"9c-axns5ckhUWQx65TSjXQID919Nbw\"",
    "mtime": "2026-12-25T12:10:32.690Z",
    "size": 156,
    "path": "../public/crm/pdf/cmaps/UniCNS-UCS2-V.bcmap"
  },
  "/crm/pdf/cmaps/UniCNS-UTF16-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"c4f3-1z1VOIx2kyAzkVzqYnu2KO2tT2Y\"",
    "mtime": "2026-12-25T12:10:32.699Z",
    "size": 50419,
    "path": "../public/crm/pdf/cmaps/UniCNS-UTF16-H.bcmap"
  },
  "/crm/pdf/cmaps/UniCNS-UTF16-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"9c-D3FS8oRcwr5NPOfg4VMGOexBYuM\"",
    "mtime": "2026-12-25T12:10:32.705Z",
    "size": 156,
    "path": "../public/crm/pdf/cmaps/UniCNS-UTF16-V.bcmap"
  },
  "/crm/pdf/cmaps/UniCNS-UTF32-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"cdc7-pYcoZOKxIcHfUGilQgHtFmxp1fE\"",
    "mtime": "2026-12-25T12:10:32.715Z",
    "size": 52679,
    "path": "../public/crm/pdf/cmaps/UniCNS-UTF32-H.bcmap"
  },
  "/crm/pdf/cmaps/UniCNS-UTF32-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"a0-3rqpisrxPzQaUAOFbvamp9+PbhQ\"",
    "mtime": "2026-12-25T12:10:32.720Z",
    "size": 160,
    "path": "../public/crm/pdf/cmaps/UniCNS-UTF32-V.bcmap"
  },
  "/crm/pdf/cmaps/UniCNS-UTF8-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"d17d-c0rRoAAz1wwZXIE1i2Q8fLoTJ7I\"",
    "mtime": "2026-12-25T12:10:32.731Z",
    "size": 53629,
    "path": "../public/crm/pdf/cmaps/UniCNS-UTF8-H.bcmap"
  },
  "/crm/pdf/cmaps/UniCNS-UTF8-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"9d-AZvQcWsqqAvBvKv9OJ09XhBluo4\"",
    "mtime": "2026-12-25T12:10:32.738Z",
    "size": 157,
    "path": "../public/crm/pdf/cmaps/UniCNS-UTF8-V.bcmap"
  },
  "/crm/pdf/cmaps/UniGB-UCS2-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"a966-hoI440y5VIxNE4rxrcGkvqYt7Dc\"",
    "mtime": "2026-12-25T12:10:32.746Z",
    "size": 43366,
    "path": "../public/crm/pdf/cmaps/UniGB-UCS2-H.bcmap"
  },
  "/crm/pdf/cmaps/UniGB-UCS2-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"c1-9YU8qDwluIjB2SXiog70TgZNBk4\"",
    "mtime": "2026-12-25T12:10:32.750Z",
    "size": 193,
    "path": "../public/crm/pdf/cmaps/UniGB-UCS2-V.bcmap"
  },
  "/crm/pdf/cmaps/UniGB-UTF16-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"ac36-KJY4Zt+1dbWLQ3DmDr2b+25WrAk\"",
    "mtime": "2026-12-25T12:10:32.758Z",
    "size": 44086,
    "path": "../public/crm/pdf/cmaps/UniGB-UTF16-H.bcmap"
  },
  "/crm/pdf/cmaps/UniGB-UTF16-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"b2-F3E3bu+XmtQsK1wBoa8dNPVFgLc\"",
    "mtime": "2026-12-25T12:10:32.763Z",
    "size": 178,
    "path": "../public/crm/pdf/cmaps/UniGB-UTF16-V.bcmap"
  },
  "/crm/pdf/cmaps/UniGB-UTF32-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"b2aa-ueonjrTDJNEqgeLWJHlUjR5xJss\"",
    "mtime": "2026-12-25T12:10:32.770Z",
    "size": 45738,
    "path": "../public/crm/pdf/cmaps/UniGB-UTF32-H.bcmap"
  },
  "/crm/pdf/cmaps/UniGB-UTF32-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"b6-gWe6UDqopsgF85vgylOLmYmKln0\"",
    "mtime": "2026-12-25T12:10:32.777Z",
    "size": 182,
    "path": "../public/crm/pdf/cmaps/UniGB-UTF32-V.bcmap"
  },
  "/crm/pdf/cmaps/UniGB-UTF8-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"b6f5-Ccx3UPadp3Q0CT5MlCETlPVmXto\"",
    "mtime": "2026-12-25T12:10:32.785Z",
    "size": 46837,
    "path": "../public/crm/pdf/cmaps/UniGB-UTF8-H.bcmap"
  },
  "/crm/pdf/cmaps/UniGB-UTF8-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"b5-4jYW+hITLHP1IHG5bnbYdkMOzs8\"",
    "mtime": "2026-12-25T12:10:32.793Z",
    "size": 181,
    "path": "../public/crm/pdf/cmaps/UniGB-UTF8-V.bcmap"
  },
  "/crm/pdf/cmaps/UniJIS-UCS2-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"635f-yvUlEl4p+k3ngIjl6xeFwa8fmVA\"",
    "mtime": "2026-12-25T12:10:32.800Z",
    "size": 25439,
    "path": "../public/crm/pdf/cmaps/UniJIS-UCS2-H.bcmap"
  },
  "/crm/pdf/cmaps/UniJIS-UCS2-HW-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"77-l8u4WZz2KRSIWosrR1lIZf/1IJk\"",
    "mtime": "2026-12-25T12:10:32.808Z",
    "size": 119,
    "path": "../public/crm/pdf/cmaps/UniJIS-UCS2-HW-H.bcmap"
  },
  "/crm/pdf/cmaps/UniJIS-UCS2-HW-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"2a8-82utnGgPS7psvPisV/U+fOIcgGs\"",
    "mtime": "2026-12-25T12:10:32.813Z",
    "size": 680,
    "path": "../public/crm/pdf/cmaps/UniJIS-UCS2-HW-V.bcmap"
  },
  "/crm/pdf/cmaps/UniJIS-UCS2-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"298-RTlldqa9VGioTiwuSuZMI/5/LoU\"",
    "mtime": "2026-12-25T12:10:32.819Z",
    "size": 664,
    "path": "../public/crm/pdf/cmaps/UniJIS-UCS2-V.bcmap"
  },
  "/crm/pdf/cmaps/UniJIS-UTF16-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"9a13-Fkmek/CkR6lOHkS/qZUUAdKQ2J0\"",
    "mtime": "2026-12-25T12:10:32.827Z",
    "size": 39443,
    "path": "../public/crm/pdf/cmaps/UniJIS-UTF16-H.bcmap"
  },
  "/crm/pdf/cmaps/UniJIS-UTF16-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"283-REArj3PgsBYIRrZB58sudauMgb0\"",
    "mtime": "2026-12-25T12:10:32.831Z",
    "size": 643,
    "path": "../public/crm/pdf/cmaps/UniJIS-UTF16-V.bcmap"
  },
  "/crm/pdf/cmaps/UniJIS-UTF32-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"9e5b-vEghFNIU4v/+hd0LdCL0jD4oLBc\"",
    "mtime": "2026-12-25T12:10:32.841Z",
    "size": 40539,
    "path": "../public/crm/pdf/cmaps/UniJIS-UTF32-H.bcmap"
  },
  "/crm/pdf/cmaps/UniJIS-UTF32-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"2a5-L17CWE/Xw59FUWGoV1UPp/6l9To\"",
    "mtime": "2026-12-25T12:10:32.845Z",
    "size": 677,
    "path": "../public/crm/pdf/cmaps/UniJIS-UTF32-V.bcmap"
  },
  "/crm/pdf/cmaps/UniJIS-UTF8-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"a2df-9HlWwcey6tvak6rCX+RUa0E+wKU\"",
    "mtime": "2026-12-25T12:10:32.854Z",
    "size": 41695,
    "path": "../public/crm/pdf/cmaps/UniJIS-UTF8-H.bcmap"
  },
  "/crm/pdf/cmaps/UniJIS-UTF8-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"2a6-s+qNIXKi9vnnPPYq5GeqhISN9tc\"",
    "mtime": "2026-12-25T12:10:32.857Z",
    "size": 678,
    "path": "../public/crm/pdf/cmaps/UniJIS-UTF8-V.bcmap"
  },
  "/crm/pdf/cmaps/UniJIS2004-UTF16-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"9a6e-uLDMZ3nTlgQmiZ/C588oZv/IAWc\"",
    "mtime": "2026-12-25T12:10:32.863Z",
    "size": 39534,
    "path": "../public/crm/pdf/cmaps/UniJIS2004-UTF16-H.bcmap"
  },
  "/crm/pdf/cmaps/UniJIS2004-UTF16-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"287-KHLLJz2rnQ27fzMYJgRd8Ydkp7A\"",
    "mtime": "2026-12-25T12:10:32.869Z",
    "size": 647,
    "path": "../public/crm/pdf/cmaps/UniJIS2004-UTF16-V.bcmap"
  },
  "/crm/pdf/cmaps/UniJIS2004-UTF32-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"9eb6-9IcjIS0a0YwLPEEWjW9jB5jgQWA\"",
    "mtime": "2026-12-25T12:10:32.877Z",
    "size": 40630,
    "path": "../public/crm/pdf/cmaps/UniJIS2004-UTF32-H.bcmap"
  },
  "/crm/pdf/cmaps/UniJIS2004-UTF32-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"2a9-7xbMsxAvxEwdRvTK1Az72wIO4nc\"",
    "mtime": "2026-12-25T12:10:32.881Z",
    "size": 681,
    "path": "../public/crm/pdf/cmaps/UniJIS2004-UTF32-V.bcmap"
  },
  "/crm/pdf/cmaps/UniJIS2004-UTF8-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"a333-OFq3YtA0mdNVOQSBdpKOAx5TQNE\"",
    "mtime": "2026-12-25T12:10:32.890Z",
    "size": 41779,
    "path": "../public/crm/pdf/cmaps/UniJIS2004-UTF8-H.bcmap"
  },
  "/crm/pdf/cmaps/UniJIS2004-UTF8-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"2aa-VlVgpZ1RdKw3mo2R8WXI7N71TgY\"",
    "mtime": "2026-12-25T12:10:32.894Z",
    "size": 682,
    "path": "../public/crm/pdf/cmaps/UniJIS2004-UTF8-V.bcmap"
  },
  "/crm/pdf/cmaps/UniJISPro-UCS2-HW-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"2c1-Pwo2QkZxdwfbgpE1kzBMt703w3g\"",
    "mtime": "2026-12-25T12:10:32.899Z",
    "size": 705,
    "path": "../public/crm/pdf/cmaps/UniJISPro-UCS2-HW-V.bcmap"
  },
  "/crm/pdf/cmaps/UniJISPro-UCS2-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"2b1-saRzBfp5r6GatpbTOvUJnTVXDFY\"",
    "mtime": "2026-12-25T12:10:32.903Z",
    "size": 689,
    "path": "../public/crm/pdf/cmaps/UniJISPro-UCS2-V.bcmap"
  },
  "/crm/pdf/cmaps/UniJISPro-UTF8-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"2d6-7WtXGu7TiNO1O55lgkrz8BRqWFc\"",
    "mtime": "2026-12-25T12:10:32.907Z",
    "size": 726,
    "path": "../public/crm/pdf/cmaps/UniJISPro-UTF8-V.bcmap"
  },
  "/crm/pdf/cmaps/UniJISX0213-UTF32-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"9e45-FclTw2Q20y90jsdGipXD5YQ9cLs\"",
    "mtime": "2026-12-25T12:10:32.913Z",
    "size": 40517,
    "path": "../public/crm/pdf/cmaps/UniJISX0213-UTF32-H.bcmap"
  },
  "/crm/pdf/cmaps/UniJISX0213-UTF32-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"2ac-374+KVUFl3tOGIHvMLgDYtdAa7w\"",
    "mtime": "2026-12-25T12:10:32.917Z",
    "size": 684,
    "path": "../public/crm/pdf/cmaps/UniJISX0213-UTF32-V.bcmap"
  },
  "/crm/pdf/cmaps/UniJISX02132004-UTF32-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"9ea0-xB3VDfAePTMx8KzbbabBuFemfPc\"",
    "mtime": "2026-12-25T12:10:32.922Z",
    "size": 40608,
    "path": "../public/crm/pdf/cmaps/UniJISX02132004-UTF32-H.bcmap"
  },
  "/crm/pdf/cmaps/UniJISX02132004-UTF32-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"2b0-nEigxlSs9Lz1He/eL32LPOUqBj0\"",
    "mtime": "2026-12-25T12:10:32.926Z",
    "size": 688,
    "path": "../public/crm/pdf/cmaps/UniJISX02132004-UTF32-V.bcmap"
  },
  "/crm/pdf/cmaps/UniKS-UCS2-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"64b7-UPzOGy4yJHkbSAKJ58TEKTi+uFQ\"",
    "mtime": "2026-12-25T12:10:32.932Z",
    "size": 25783,
    "path": "../public/crm/pdf/cmaps/UniKS-UCS2-H.bcmap"
  },
  "/crm/pdf/cmaps/UniKS-UCS2-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"b2-Z0Oz4HNw/UmWK5fZe+d9ro0Yqrs\"",
    "mtime": "2026-12-25T12:10:32.935Z",
    "size": 178,
    "path": "../public/crm/pdf/cmaps/UniKS-UCS2-V.bcmap"
  },
  "/crm/pdf/cmaps/UniKS-UTF16-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"66d7-T0YDQIlm2awpqWw6Z1W58j56qVM\"",
    "mtime": "2026-12-25T12:10:32.939Z",
    "size": 26327,
    "path": "../public/crm/pdf/cmaps/UniKS-UTF16-H.bcmap"
  },
  "/crm/pdf/cmaps/UniKS-UTF16-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"a4-z9v78LDo75j+9iNupXDHNGXaFYE\"",
    "mtime": "2026-12-25T12:10:32.942Z",
    "size": 164,
    "path": "../public/crm/pdf/cmaps/UniKS-UTF16-V.bcmap"
  },
  "/crm/pdf/cmaps/UniKS-UTF32-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"6753-aw6Y4WQY+lqGM4s/s2HxcAlx9kk\"",
    "mtime": "2026-12-25T12:10:32.946Z",
    "size": 26451,
    "path": "../public/crm/pdf/cmaps/UniKS-UTF32-H.bcmap"
  },
  "/crm/pdf/cmaps/UniKS-UTF32-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"a8-c700OxiKgEcesVZlX1sZKQP4bL8\"",
    "mtime": "2026-12-25T12:10:32.950Z",
    "size": 168,
    "path": "../public/crm/pdf/cmaps/UniKS-UTF32-V.bcmap"
  },
  "/crm/pdf/cmaps/UniKS-UTF8-H.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"6c8e-gRfTHkmKjw+3wiPEFyuogcBJbG8\"",
    "mtime": "2026-12-25T12:10:32.954Z",
    "size": 27790,
    "path": "../public/crm/pdf/cmaps/UniKS-UTF8-H.bcmap"
  },
  "/crm/pdf/cmaps/UniKS-UTF8-V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"a9-WGxklIpn5MsS3mTiIbDcPZ5H3t8\"",
    "mtime": "2026-12-25T12:10:32.957Z",
    "size": 169,
    "path": "../public/crm/pdf/cmaps/UniKS-UTF8-V.bcmap"
  },
  "/crm/pdf/cmaps/V.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"a6-mXkPEsohoZa8HYNq5b8K16+V4Hk\"",
    "mtime": "2026-12-25T12:10:32.961Z",
    "size": 166,
    "path": "../public/crm/pdf/cmaps/V.bcmap"
  },
  "/crm/pdf/cmaps/WP-Symbol.bcmap": {
    "type": "text/plain; charset=utf-8",
    "etag": "\"b3-OmQXq61GChoIO+dWNsAU86c5N7U\"",
    "mtime": "2026-12-25T12:10:32.964Z",
    "size": 179,
    "path": "../public/crm/pdf/cmaps/WP-Symbol.bcmap"
  },
  "/studio-assets/keri/Eyebrows/eyebrows1_1.png": {
    "type": "image/png",
    "etag": "\"470b-IErLvhd1If2KZk/1DlXrz4oDNXc\"",
    "mtime": "2026-10-01T12:43:07.267Z",
    "size": 18187,
    "path": "../public/studio-assets/keri/Eyebrows/eyebrows1_1.png"
  },
  "/studio-assets/keri/Eyebrows/eyebrows2_1.png": {
    "type": "image/png",
    "etag": "\"44c2-/BfmRHD59xQiBe+xfA2dZhSnSIs\"",
    "mtime": "2026-10-01T12:43:07.267Z",
    "size": 17602,
    "path": "../public/studio-assets/keri/Eyebrows/eyebrows2_1.png"
  },
  "/studio-assets/keri/Eyebrows/eyebrows3_1.png": {
    "type": "image/png",
    "etag": "\"4348-czkyNwrJ5ufKtXNlh688yzzZ5S8\"",
    "mtime": "2026-10-01T12:43:07.267Z",
    "size": 17224,
    "path": "../public/studio-assets/keri/Eyebrows/eyebrows3_1.png"
  },
  "/studio-assets/keri/Eyebrows/eyebrows4_1.png": {
    "type": "image/png",
    "etag": "\"415b-vga3zcIsrgyGn/jmmh0gYtgwEyk\"",
    "mtime": "2026-10-01T12:43:07.267Z",
    "size": 16731,
    "path": "../public/studio-assets/keri/Eyebrows/eyebrows4_1.png"
  },
  "/studio-assets/keri/Eyebrows/eyebrows5_1.png": {
    "type": "image/png",
    "etag": "\"3e9c-9mUWfcPe8XnithW1rbvQQPuAVSw\"",
    "mtime": "2026-10-01T12:43:07.267Z",
    "size": 16028,
    "path": "../public/studio-assets/keri/Eyebrows/eyebrows5_1.png"
  },
  "/studio-assets/keri/Bottoms/bottom1_1.png": {
    "type": "image/png",
    "etag": "\"68a49-U2nCo/9FmmW8jgLsIacb9fro7EY\"",
    "mtime": "2026-10-01T12:43:07.224Z",
    "size": 428617,
    "path": "../public/studio-assets/keri/Bottoms/bottom1_1.png"
  },
  "/studio-assets/keri/Bottoms/bottom1_2.png": {
    "type": "image/png",
    "etag": "\"6fe9f-yes8hzXYH3L60lqIAHcVOQuScAw\"",
    "mtime": "2026-10-01T12:43:07.227Z",
    "size": 458399,
    "path": "../public/studio-assets/keri/Bottoms/bottom1_2.png"
  },
  "/studio-assets/keri/Bottoms/bottom1_3.png": {
    "type": "image/png",
    "etag": "\"72c10-tSkGiPGsdLrkHicgaV7BQmPf25s\"",
    "mtime": "2026-10-01T12:43:07.232Z",
    "size": 470032,
    "path": "../public/studio-assets/keri/Bottoms/bottom1_3.png"
  },
  "/studio-assets/keri/Bottoms/bottom1_4.png": {
    "type": "image/png",
    "etag": "\"7501f-aEZOYVNt/tzyy4CmyO7TFF4ng1k\"",
    "mtime": "2026-10-01T12:43:07.234Z",
    "size": 479263,
    "path": "../public/studio-assets/keri/Bottoms/bottom1_4.png"
  },
  "/studio-assets/keri/Bottoms/bottom1_5.png": {
    "type": "image/png",
    "etag": "\"74fe0-+QEQiJZlmIorVUQDC5jeMXysacs\"",
    "mtime": "2026-10-01T12:43:07.239Z",
    "size": 479200,
    "path": "../public/studio-assets/keri/Bottoms/bottom1_5.png"
  },
  "/studio-assets/keri/Bottoms/bottom1_6.png": {
    "type": "image/png",
    "etag": "\"3c3e4-Dq/NFi6dAVnrpCAH+gqSgokn58I\"",
    "mtime": "2026-10-01T12:43:07.241Z",
    "size": 246756,
    "path": "../public/studio-assets/keri/Bottoms/bottom1_6.png"
  },
  "/studio-assets/keri/Bottoms/bottom2_1.png": {
    "type": "image/png",
    "etag": "\"295c7-1tn2vh/GQQKzdATpJ1YZWJj7NDI\"",
    "mtime": "2026-10-01T12:43:07.241Z",
    "size": 169415,
    "path": "../public/studio-assets/keri/Bottoms/bottom2_1.png"
  },
  "/studio-assets/keri/Bottoms/bottom2_2.png": {
    "type": "image/png",
    "etag": "\"43bc3-W4+p1PZdLuH6vvPsoiqwxtwY4kU\"",
    "mtime": "2026-10-01T12:43:07.244Z",
    "size": 277443,
    "path": "../public/studio-assets/keri/Bottoms/bottom2_2.png"
  },
  "/studio-assets/keri/Bottoms/bottom2_3.png": {
    "type": "image/png",
    "etag": "\"45967-kVFHNxhjTTgLEBjrpQB7PlvsLMo\"",
    "mtime": "2026-10-01T12:43:07.247Z",
    "size": 285031,
    "path": "../public/studio-assets/keri/Bottoms/bottom2_3.png"
  },
  "/studio-assets/keri/Bottoms/bottom2_4.png": {
    "type": "image/png",
    "etag": "\"4504d-bCq6Vc6ou+SR/WqG8SobyN1zWGs\"",
    "mtime": "2026-10-01T12:43:07.247Z",
    "size": 282701,
    "path": "../public/studio-assets/keri/Bottoms/bottom2_4.png"
  },
  "/studio-assets/keri/Bottoms/bottom2_5.png": {
    "type": "image/png",
    "etag": "\"3ca40-AVktwgO21negwjPIh6bZCtA0HQ0\"",
    "mtime": "2026-10-01T12:43:07.247Z",
    "size": 248384,
    "path": "../public/studio-assets/keri/Bottoms/bottom2_5.png"
  },
  "/studio-assets/keri/Bottoms/bottom2_6.png": {
    "type": "image/png",
    "etag": "\"2988b-x50zfwHmo/2DbAS6nvjpRmslvfM\"",
    "mtime": "2026-10-01T12:43:07.247Z",
    "size": 170123,
    "path": "../public/studio-assets/keri/Bottoms/bottom2_6.png"
  },
  "/studio-assets/keri/Bottoms/bottom3_2.PNG": {
    "type": "image/png",
    "etag": "\"48849-14gxSYGHiiFUUHlkzYqPMbLnUic\"",
    "mtime": "2026-10-01T12:43:07.254Z",
    "size": 297033,
    "path": "../public/studio-assets/keri/Bottoms/bottom3_2.PNG"
  },
  "/studio-assets/keri/Bottoms/bottom3_1.png": {
    "type": "image/png",
    "etag": "\"4871d-Bm/fdhhgHeKpSynqT1OzbdyyKUA\"",
    "mtime": "2026-10-01T12:43:07.254Z",
    "size": 296733,
    "path": "../public/studio-assets/keri/Bottoms/bottom3_1.png"
  },
  "/studio-assets/keri/Bottoms/bottom3_3.png": {
    "type": "image/png",
    "etag": "\"48ccd-DTx4ldW8Vb7AhruGRlFkPl2S/eY\"",
    "mtime": "2026-10-01T12:43:07.261Z",
    "size": 298189,
    "path": "../public/studio-assets/keri/Bottoms/bottom3_3.png"
  },
  "/studio-assets/keri/Bottoms/bottom3_4.png": {
    "type": "image/png",
    "etag": "\"3e915-lDWKYTtB1cRNJwg/f/5LdgVJ3GI\"",
    "mtime": "2026-10-01T12:43:07.262Z",
    "size": 256277,
    "path": "../public/studio-assets/keri/Bottoms/bottom3_4.png"
  },
  "/studio-assets/keri/Bottoms/bottom3_5.png": {
    "type": "image/png",
    "etag": "\"2b60a-iPWRhjIeKOKkU9cIRDBOJJl0Cgo\"",
    "mtime": "2026-10-01T12:43:07.262Z",
    "size": 177674,
    "path": "../public/studio-assets/keri/Bottoms/bottom3_5.png"
  },
  "/studio-assets/keri/Bottoms/bottom3_6.png": {
    "type": "image/png",
    "etag": "\"50506-dVPAP3IF2P+aUuMHpJV6fPdIDlo\"",
    "mtime": "2026-10-01T12:43:07.267Z",
    "size": 328966,
    "path": "../public/studio-assets/keri/Bottoms/bottom3_6.png"
  },
  "/studio-assets/keri/Base/base1.png": {
    "type": "image/png",
    "etag": "\"6ca47-gSO0qo73816Uigo+m4A2eX1aG6c\"",
    "mtime": "2026-10-01T12:43:07.208Z",
    "size": 444999,
    "path": "../public/studio-assets/keri/Base/base1.png"
  },
  "/studio-assets/keri/Base/base2.png": {
    "type": "image/png",
    "etag": "\"6ce33-oz0mNf7LiIpj7g0yfh6Sp7XJTxE\"",
    "mtime": "2026-10-01T12:43:07.211Z",
    "size": 446003,
    "path": "../public/studio-assets/keri/Base/base2.png"
  },
  "/studio-assets/keri/Base/base3.png": {
    "type": "image/png",
    "etag": "\"562d5-O03BTBIS+fKFFoEHEmMl2LeO+cw\"",
    "mtime": "2026-10-01T12:43:07.214Z",
    "size": 352981,
    "path": "../public/studio-assets/keri/Base/base3.png"
  },
  "/studio-assets/keri/Base/base4.png": {
    "type": "image/png",
    "etag": "\"50265-u4XsmjR7tKwSEM+9k3BOIdBdB2s\"",
    "mtime": "2026-10-01T12:43:07.217Z",
    "size": 328293,
    "path": "../public/studio-assets/keri/Base/base4.png"
  },
  "/studio-assets/keri/Base/base5.png": {
    "type": "image/png",
    "etag": "\"4c881-CRaRq0kBP5IAh5khCMosEoTpP3U\"",
    "mtime": "2026-10-01T12:43:07.220Z",
    "size": 313473,
    "path": "../public/studio-assets/keri/Base/base5.png"
  },
  "/studio-assets/keri/Mouth/mouth1_1.png": {
    "type": "image/png",
    "etag": "\"351b-ig/aqageFvc0nJ/Ai/Eg88mRMjg\"",
    "mtime": "2026-10-01T12:43:07.406Z",
    "size": 13595,
    "path": "../public/studio-assets/keri/Mouth/mouth1_1.png"
  },
  "/studio-assets/keri/Mouth/mouth2_1.png": {
    "type": "image/png",
    "etag": "\"33f1-ofdR2CRh2bA38L/S/wTEhnITVTY\"",
    "mtime": "2026-10-01T12:43:07.406Z",
    "size": 13297,
    "path": "../public/studio-assets/keri/Mouth/mouth2_1.png"
  },
  "/studio-assets/keri/Mouth/mouth3_1.png": {
    "type": "image/png",
    "etag": "\"32dd-oLXVum0dHa4aVx0JHGo9dVUFio0\"",
    "mtime": "2026-10-01T12:43:07.406Z",
    "size": 13021,
    "path": "../public/studio-assets/keri/Mouth/mouth3_1.png"
  },
  "/studio-assets/keri/Mouth/mouth4_1.png": {
    "type": "image/png",
    "etag": "\"325d-PM17KcDDka00gLbTwn/c5kZuapo\"",
    "mtime": "2026-10-01T12:43:07.406Z",
    "size": 12893,
    "path": "../public/studio-assets/keri/Mouth/mouth4_1.png"
  },
  "/studio-assets/keri/Mouth/mouth5_1.png": {
    "type": "image/png",
    "etag": "\"31bb-b67joV/pIcjrsSBrRQN6XybyUZc\"",
    "mtime": "2026-10-01T12:43:07.406Z",
    "size": 12731,
    "path": "../public/studio-assets/keri/Mouth/mouth5_1.png"
  },
  "/studio-assets/keri/Eyes/eyes1_1.png": {
    "type": "image/png",
    "etag": "\"b4ae-yZV78jwZRXOK8/8qiNFusIgL1/s\"",
    "mtime": "2026-10-01T12:43:07.267Z",
    "size": 46254,
    "path": "../public/studio-assets/keri/Eyes/eyes1_1.png"
  },
  "/studio-assets/keri/Eyes/eyes1_10.png": {
    "type": "image/png",
    "etag": "\"aeef-DquJvhxyVzjsh2UTemfDNdR2R+A\"",
    "mtime": "2026-10-01T12:43:07.267Z",
    "size": 44783,
    "path": "../public/studio-assets/keri/Eyes/eyes1_10.png"
  },
  "/studio-assets/keri/Eyes/eyes1_2.png": {
    "type": "image/png",
    "etag": "\"b5f1-720Ke4tEkgq+l3xXS02HhavnhfA\"",
    "mtime": "2026-10-01T12:43:07.267Z",
    "size": 46577,
    "path": "../public/studio-assets/keri/Eyes/eyes1_2.png"
  },
  "/studio-assets/keri/Eyes/eyes1_3.png": {
    "type": "image/png",
    "etag": "\"b615-flaWwbopECAze/hXkqX8nmu20Mo\"",
    "mtime": "2026-10-01T12:43:07.267Z",
    "size": 46613,
    "path": "../public/studio-assets/keri/Eyes/eyes1_3.png"
  },
  "/studio-assets/keri/Eyes/eyes1_4.png": {
    "type": "image/png",
    "etag": "\"b68c-EJoQK1pCwnpWiZjFaz1doF420tY\"",
    "mtime": "2026-10-01T12:43:07.267Z",
    "size": 46732,
    "path": "../public/studio-assets/keri/Eyes/eyes1_4.png"
  },
  "/studio-assets/keri/Eyes/eyes1_5.png": {
    "type": "image/png",
    "etag": "\"b5b1-Fyjbj78mDMPjNfczGtm2h5xMuYM\"",
    "mtime": "2026-10-01T12:43:07.267Z",
    "size": 46513,
    "path": "../public/studio-assets/keri/Eyes/eyes1_5.png"
  },
  "/studio-assets/keri/Eyes/eyes1_6.png": {
    "type": "image/png",
    "etag": "\"b700-DKtl216VP8Axuk8Syu/c9jODcDc\"",
    "mtime": "2026-10-01T12:43:07.267Z",
    "size": 46848,
    "path": "../public/studio-assets/keri/Eyes/eyes1_6.png"
  },
  "/studio-assets/keri/Eyes/eyes1_7.png": {
    "type": "image/png",
    "etag": "\"b65d-m11veHGb5MpcmxF3TTpwcjj8q9w\"",
    "mtime": "2026-10-01T12:43:07.267Z",
    "size": 46685,
    "path": "../public/studio-assets/keri/Eyes/eyes1_7.png"
  },
  "/studio-assets/keri/Eyes/eyes1_8.png": {
    "type": "image/png",
    "etag": "\"b5fa-EUMV/SVnzfh0aZGubcTM/5nD7hY\"",
    "mtime": "2026-10-01T12:43:07.267Z",
    "size": 46586,
    "path": "../public/studio-assets/keri/Eyes/eyes1_8.png"
  },
  "/studio-assets/keri/Eyes/eyes1_9.png": {
    "type": "image/png",
    "etag": "\"b1a2-OsG4sPE4eaczkruJflh2DLo9MuA\"",
    "mtime": "2026-10-01T12:43:07.273Z",
    "size": 45474,
    "path": "../public/studio-assets/keri/Eyes/eyes1_9.png"
  },
  "/studio-assets/keri/Eyes/eyes2_1.png": {
    "type": "image/png",
    "etag": "\"91fc-rEIcneyiU6+D27uUTm2gKW2KADQ\"",
    "mtime": "2026-10-01T12:43:07.274Z",
    "size": 37372,
    "path": "../public/studio-assets/keri/Eyes/eyes2_1.png"
  },
  "/studio-assets/keri/Eyes/eyes2_10.png": {
    "type": "image/png",
    "etag": "\"8e90-3ovFRDrkxSJOgA/1pGFimxYrhjs\"",
    "mtime": "2026-10-01T12:43:07.274Z",
    "size": 36496,
    "path": "../public/studio-assets/keri/Eyes/eyes2_10.png"
  },
  "/studio-assets/keri/Eyes/eyes2_2.png": {
    "type": "image/png",
    "etag": "\"92e4-geVJl+73rwqCTq1H4Q/MDFRTbiM\"",
    "mtime": "2026-10-01T12:43:07.274Z",
    "size": 37604,
    "path": "../public/studio-assets/keri/Eyes/eyes2_2.png"
  },
  "/studio-assets/keri/Eyes/eyes2_3.png": {
    "type": "image/png",
    "etag": "\"92db-E6dqas+dla5pLqmjqaaquEe37y8\"",
    "mtime": "2026-10-01T12:43:07.274Z",
    "size": 37595,
    "path": "../public/studio-assets/keri/Eyes/eyes2_3.png"
  },
  "/studio-assets/keri/Eyes/eyes2_4.png": {
    "type": "image/png",
    "etag": "\"936b-cAkK5JWcdoNlpPtsI8taPF/7QVk\"",
    "mtime": "2026-10-01T12:43:07.274Z",
    "size": 37739,
    "path": "../public/studio-assets/keri/Eyes/eyes2_4.png"
  },
  "/studio-assets/keri/Eyes/eyes2_5.png": {
    "type": "image/png",
    "etag": "\"92a7-lFpDtoBmRiyBt7zsIpsq+5lBlFI\"",
    "mtime": "2026-10-01T12:43:07.276Z",
    "size": 37543,
    "path": "../public/studio-assets/keri/Eyes/eyes2_5.png"
  },
  "/studio-assets/keri/Eyes/eyes2_6.png": {
    "type": "image/png",
    "etag": "\"93b7-rkYeDeGMiyJ/s+ISg7j0V8F1X7Y\"",
    "mtime": "2026-10-01T12:43:07.276Z",
    "size": 37815,
    "path": "../public/studio-assets/keri/Eyes/eyes2_6.png"
  },
  "/studio-assets/keri/Eyes/eyes2_7.png": {
    "type": "image/png",
    "etag": "\"9308-BACYIpmGLghJtk6PZLa7gkVTJc4\"",
    "mtime": "2026-10-01T12:43:07.277Z",
    "size": 37640,
    "path": "../public/studio-assets/keri/Eyes/eyes2_7.png"
  },
  "/studio-assets/keri/Eyes/eyes2_8.png": {
    "type": "image/png",
    "etag": "\"9312-aQAKr2deZZXrcp4p6akm7EytFQQ\"",
    "mtime": "2026-10-01T12:43:07.277Z",
    "size": 37650,
    "path": "../public/studio-assets/keri/Eyes/eyes2_8.png"
  },
  "/studio-assets/keri/Eyes/eyes2_9.png": {
    "type": "image/png",
    "etag": "\"8ff6-zT5HpI6wDIrRjxcmoaIbt9IHEz8\"",
    "mtime": "2026-10-01T12:43:07.277Z",
    "size": 36854,
    "path": "../public/studio-assets/keri/Eyes/eyes2_9.png"
  },
  "/studio-assets/keri/Eyes/eyes3_1.png": {
    "type": "image/png",
    "etag": "\"7978-2hdxZLCypc5xPafGrsg+O8RzVFk\"",
    "mtime": "2026-10-01T12:43:07.277Z",
    "size": 31096,
    "path": "../public/studio-assets/keri/Eyes/eyes3_1.png"
  },
  "/studio-assets/keri/Eyes/eyes3_10.png": {
    "type": "image/png",
    "etag": "\"7880-WR1l6L00/M4IWp0YW+kBcvPfmGQ\"",
    "mtime": "2026-10-01T12:43:07.277Z",
    "size": 30848,
    "path": "../public/studio-assets/keri/Eyes/eyes3_10.png"
  },
  "/studio-assets/keri/Eyes/eyes3_2.png": {
    "type": "image/png",
    "etag": "\"79e7-qQmYGYup9wCiaXFbF3AqpwqM7L8\"",
    "mtime": "2026-10-01T12:43:07.277Z",
    "size": 31207,
    "path": "../public/studio-assets/keri/Eyes/eyes3_2.png"
  },
  "/studio-assets/keri/Eyes/eyes3_4.png": {
    "type": "image/png",
    "etag": "\"7a11-pfbmx9NStGB01i2+ROE8juiahdQ\"",
    "mtime": "2026-10-01T12:43:07.277Z",
    "size": 31249,
    "path": "../public/studio-assets/keri/Eyes/eyes3_4.png"
  },
  "/studio-assets/keri/Eyes/eyes3_3.png": {
    "type": "image/png",
    "etag": "\"7a09-LL7Uq1NM0Z28VVtxwW2iineQDQY\"",
    "mtime": "2026-10-01T12:43:07.277Z",
    "size": 31241,
    "path": "../public/studio-assets/keri/Eyes/eyes3_3.png"
  },
  "/studio-assets/keri/Eyes/eyes3_5.png": {
    "type": "image/png",
    "etag": "\"79c9-2MiQX9+NKFPLxFkSMOaS0uvuxZE\"",
    "mtime": "2026-10-01T12:43:07.277Z",
    "size": 31177,
    "path": "../public/studio-assets/keri/Eyes/eyes3_5.png"
  },
  "/studio-assets/keri/Eyes/eyes3_6.png": {
    "type": "image/png",
    "etag": "\"7a1d-8JKcIB93gTgbhQacJfg/E9bB9OY\"",
    "mtime": "2026-10-01T12:43:07.277Z",
    "size": 31261,
    "path": "../public/studio-assets/keri/Eyes/eyes3_6.png"
  },
  "/studio-assets/keri/Eyes/eyes3_7.png": {
    "type": "image/png",
    "etag": "\"79fb-TieMn8BW8bIwTUGbMLdxgQEacF0\"",
    "mtime": "2026-10-01T12:43:07.277Z",
    "size": 31227,
    "path": "../public/studio-assets/keri/Eyes/eyes3_7.png"
  },
  "/studio-assets/keri/Eyes/eyes3_8.png": {
    "type": "image/png",
    "etag": "\"79f6-UiGzZTAOUGG89weOCh71NVVGfwg\"",
    "mtime": "2026-10-01T12:43:07.277Z",
    "size": 31222,
    "path": "../public/studio-assets/keri/Eyes/eyes3_8.png"
  },
  "/studio-assets/keri/Eyes/eyes3_9.png": {
    "type": "image/png",
    "etag": "\"7971-jAf/XBvoIABBgjk//dnT/jKSroI\"",
    "mtime": "2026-10-01T12:43:07.277Z",
    "size": 31089,
    "path": "../public/studio-assets/keri/Eyes/eyes3_9.png"
  },
  "/studio-assets/keri/Hair/hair1_1.png": {
    "type": "image/png",
    "etag": "\"3454c-g8YgwwMB/E2309hahVsP8ZUhVak\"",
    "mtime": "2026-10-01T12:43:07.277Z",
    "size": 214348,
    "path": "../public/studio-assets/keri/Hair/hair1_1.png"
  },
  "/studio-assets/keri/Hair/hair1_10.png": {
    "type": "image/png",
    "etag": "\"47541-nP3fxm7n+UQgrJ71RzaE+J/RWwY\"",
    "mtime": "2026-10-01T12:43:07.285Z",
    "size": 292161,
    "path": "../public/studio-assets/keri/Hair/hair1_10.png"
  },
  "/studio-assets/keri/Hair/hair1_11.png": {
    "type": "image/png",
    "etag": "\"2eb30-3HmSSgmHhQ+0+KpOG2tFe0ZmJHA\"",
    "mtime": "2026-10-01T12:43:07.285Z",
    "size": 191280,
    "path": "../public/studio-assets/keri/Hair/hair1_11.png"
  },
  "/studio-assets/keri/Hair/hair1_12.png": {
    "type": "image/png",
    "etag": "\"3fa38-M0UQkO3Bf9xhJkL/QT52qeX0IOQ\"",
    "mtime": "2026-10-01T12:43:07.285Z",
    "size": 260664,
    "path": "../public/studio-assets/keri/Hair/hair1_12.png"
  },
  "/studio-assets/keri/Hair/hair1_13.png": {
    "type": "image/png",
    "etag": "\"3a6c0-OD748bnaKaPliEWd5W3kM/n1wX0\"",
    "mtime": "2026-10-01T12:43:07.291Z",
    "size": 239296,
    "path": "../public/studio-assets/keri/Hair/hair1_13.png"
  },
  "/studio-assets/keri/Hair/hair1_14.png": {
    "type": "image/png",
    "etag": "\"41041-LIGKSOEYEEr/vYexa7Vyef3uUqg\"",
    "mtime": "2026-10-01T12:43:07.292Z",
    "size": 266305,
    "path": "../public/studio-assets/keri/Hair/hair1_14.png"
  },
  "/studio-assets/keri/Hair/hair1_15.png": {
    "type": "image/png",
    "etag": "\"40e5e-CjUMl2ukl3tvUAuZn5muu3DOJ5o\"",
    "mtime": "2026-10-01T12:43:07.295Z",
    "size": 265822,
    "path": "../public/studio-assets/keri/Hair/hair1_15.png"
  },
  "/studio-assets/keri/Hair/hair1_2.png": {
    "type": "image/png",
    "etag": "\"370bc-UcNatuyw0a505pEkxUcKJPE5qJE\"",
    "mtime": "2026-10-01T12:43:07.295Z",
    "size": 225468,
    "path": "../public/studio-assets/keri/Hair/hair1_2.png"
  },
  "/studio-assets/keri/Hair/hair1_3.png": {
    "type": "image/png",
    "etag": "\"34fd7-YxFO+7LSp7eFXbboUyn8xhSR7mo\"",
    "mtime": "2026-10-01T12:43:07.300Z",
    "size": 217047,
    "path": "../public/studio-assets/keri/Hair/hair1_3.png"
  },
  "/studio-assets/keri/Hair/hair1_4.png": {
    "type": "image/png",
    "etag": "\"33983-tI6dIjXLO3x/e8aox8PMfIQ7ZZc\"",
    "mtime": "2026-10-01T12:43:07.300Z",
    "size": 211331,
    "path": "../public/studio-assets/keri/Hair/hair1_4.png"
  },
  "/studio-assets/keri/Hair/hair1_6.png": {
    "type": "image/png",
    "etag": "\"2ac92-FjadsRpu23Nli6behllAY1VQ+1M\"",
    "mtime": "2026-10-01T12:43:07.300Z",
    "size": 175250,
    "path": "../public/studio-assets/keri/Hair/hair1_6.png"
  },
  "/studio-assets/keri/Hair/hair1_5.png": {
    "type": "image/png",
    "etag": "\"2f6dd-zYykrzhVa/n+cBVQTlSBEjNE2WI\"",
    "mtime": "2026-10-01T12:43:07.300Z",
    "size": 194269,
    "path": "../public/studio-assets/keri/Hair/hair1_5.png"
  },
  "/studio-assets/keri/Hair/hair1_7.png": {
    "type": "image/png",
    "etag": "\"25872-OSqQE03tYaw12LQPEro56bhM6T8\"",
    "mtime": "2026-10-01T12:43:07.300Z",
    "size": 153714,
    "path": "../public/studio-assets/keri/Hair/hair1_7.png"
  },
  "/studio-assets/keri/Hair/hair1_8.png": {
    "type": "image/png",
    "etag": "\"32232-PlpzVIIWAcWrANsX2lVKLV3sMAs\"",
    "mtime": "2026-10-01T12:43:07.308Z",
    "size": 205362,
    "path": "../public/studio-assets/keri/Hair/hair1_8.png"
  },
  "/studio-assets/keri/Hair/hair1_9.png": {
    "type": "image/png",
    "etag": "\"42579-UXQg5kBYTpMWLxYsbKqOtU2F4x8\"",
    "mtime": "2026-10-01T12:43:07.308Z",
    "size": 271737,
    "path": "../public/studio-assets/keri/Hair/hair1_9.png"
  },
  "/studio-assets/keri/Hair/hair2_1.png": {
    "type": "image/png",
    "etag": "\"27d65-TogS7H9IjPp9im+mnm9MUv8RmLM\"",
    "mtime": "2026-10-01T12:43:07.308Z",
    "size": 163173,
    "path": "../public/studio-assets/keri/Hair/hair2_1.png"
  },
  "/studio-assets/keri/Hair/hair2_10.png": {
    "type": "image/png",
    "etag": "\"337f3-8nD8VOY5Dh1cl/r3mSUmkKOjvVc\"",
    "mtime": "2026-10-01T12:43:07.308Z",
    "size": 210931,
    "path": "../public/studio-assets/keri/Hair/hair2_10.png"
  },
  "/studio-assets/keri/Hair/hair2_11.png": {
    "type": "image/png",
    "etag": "\"1f5eb-Rxu75Z8YMbnjibX/RUHx16VotyY\"",
    "mtime": "2026-10-01T12:43:07.315Z",
    "size": 128491,
    "path": "../public/studio-assets/keri/Hair/hair2_11.png"
  },
  "/studio-assets/keri/Hair/hair2_12.png": {
    "type": "image/png",
    "etag": "\"2cb9c-0KkYtwqTprsfwonGpMH/9feq8pQ\"",
    "mtime": "2026-10-01T12:43:07.315Z",
    "size": 183196,
    "path": "../public/studio-assets/keri/Hair/hair2_12.png"
  },
  "/studio-assets/keri/Hair/hair2_13.png": {
    "type": "image/png",
    "etag": "\"28fcc-JUoV0jGToEh7ZPHLi/+sPj9NXj8\"",
    "mtime": "2026-10-01T12:43:07.315Z",
    "size": 167884,
    "path": "../public/studio-assets/keri/Hair/hair2_13.png"
  },
  "/studio-assets/keri/Hair/hair2_14.png": {
    "type": "image/png",
    "etag": "\"2dc2b-QH/JRktvw/enhYXKa7WhbSi78RI\"",
    "mtime": "2026-10-01T12:43:07.315Z",
    "size": 187435,
    "path": "../public/studio-assets/keri/Hair/hair2_14.png"
  },
  "/studio-assets/keri/Hair/hair2_15.png": {
    "type": "image/png",
    "etag": "\"2db4e-TyMCIEIU3b+JuA4qgTIV8TXRkgk\"",
    "mtime": "2026-10-01T12:43:07.321Z",
    "size": 187214,
    "path": "../public/studio-assets/keri/Hair/hair2_15.png"
  },
  "/studio-assets/keri/Hair/hair2_2.png": {
    "type": "image/png",
    "etag": "\"27156-UKLJp/RNddEShOZZ2i87HUoGbmI\"",
    "mtime": "2026-10-01T12:43:07.324Z",
    "size": 160086,
    "path": "../public/studio-assets/keri/Hair/hair2_2.png"
  },
  "/studio-assets/keri/Hair/hair2_3.png": {
    "type": "image/png",
    "etag": "\"2d3f4-AxU1FagrkRSU0oQURjAICROJt2g\"",
    "mtime": "2026-10-01T12:43:07.324Z",
    "size": 185332,
    "path": "../public/studio-assets/keri/Hair/hair2_3.png"
  },
  "/studio-assets/keri/Hair/hair2_4.png": {
    "type": "image/png",
    "etag": "\"2b621-73mJlT2E2MM+YqUfHLDAkDY2aZc\"",
    "mtime": "2026-10-01T12:43:07.329Z",
    "size": 177697,
    "path": "../public/studio-assets/keri/Hair/hair2_4.png"
  },
  "/studio-assets/keri/Hair/hair2_5.png": {
    "type": "image/png",
    "etag": "\"2630b-7vRQRaRzneKolDwoYq+GokHASUE\"",
    "mtime": "2026-10-01T12:43:07.329Z",
    "size": 156427,
    "path": "../public/studio-assets/keri/Hair/hair2_5.png"
  },
  "/studio-assets/keri/Hair/hair2_6.png": {
    "type": "image/png",
    "etag": "\"1d49e-5PADKvIGqGgil3EwRXfBbWDynuw\"",
    "mtime": "2026-10-01T12:43:07.329Z",
    "size": 119966,
    "path": "../public/studio-assets/keri/Hair/hair2_6.png"
  },
  "/studio-assets/keri/Hair/hair2_7.png": {
    "type": "image/png",
    "etag": "\"1a61d-76vKzqWslq7bFZzIAsdECuDLDvA\"",
    "mtime": "2026-10-01T12:43:07.333Z",
    "size": 108061,
    "path": "../public/studio-assets/keri/Hair/hair2_7.png"
  },
  "/studio-assets/keri/Hair/hair2_8.png": {
    "type": "image/png",
    "etag": "\"240d3-OCv6T6oDKjQjgLK1mhZ6NZ9Bg8I\"",
    "mtime": "2026-10-01T12:43:07.334Z",
    "size": 147667,
    "path": "../public/studio-assets/keri/Hair/hair2_8.png"
  },
  "/studio-assets/keri/Hair/hair2_9.png": {
    "type": "image/png",
    "etag": "\"2f101-VXnhJtJBzdjruqTEYIXwrFU5qwg\"",
    "mtime": "2026-10-01T12:43:07.334Z",
    "size": 192769,
    "path": "../public/studio-assets/keri/Hair/hair2_9.png"
  },
  "/studio-assets/keri/Hair/hair3_1.png": {
    "type": "image/png",
    "etag": "\"1b860-GzWgpNgc5uyLTAknUtrOGJoPN8s\"",
    "mtime": "2026-10-01T12:43:07.334Z",
    "size": 112736,
    "path": "../public/studio-assets/keri/Hair/hair3_1.png"
  },
  "/studio-assets/keri/Hair/hair3_10.png": {
    "type": "image/png",
    "etag": "\"220f1-eouQyLFlXTsxFG6psBr3LcAm4uA\"",
    "mtime": "2026-10-01T12:43:07.338Z",
    "size": 139505,
    "path": "../public/studio-assets/keri/Hair/hair3_10.png"
  },
  "/studio-assets/keri/Hair/hair3_11.png": {
    "type": "image/png",
    "etag": "\"16f05-Am/dp6mF5vBrFym9X2S5L7m51hc\"",
    "mtime": "2026-10-01T12:43:07.339Z",
    "size": 93957,
    "path": "../public/studio-assets/keri/Hair/hair3_11.png"
  },
  "/studio-assets/keri/Hair/hair3_12.png": {
    "type": "image/png",
    "etag": "\"1fd08-pNPxiiLMGip2nzfhXos2ggLym3c\"",
    "mtime": "2026-10-01T12:43:07.339Z",
    "size": 130312,
    "path": "../public/studio-assets/keri/Hair/hair3_12.png"
  },
  "/studio-assets/keri/Hair/hair3_13.png": {
    "type": "image/png",
    "etag": "\"1c257-SM0OGmx4oSc0gK4Zx2Y0gRaBgLg\"",
    "mtime": "2026-10-01T12:43:07.339Z",
    "size": 115287,
    "path": "../public/studio-assets/keri/Hair/hair3_13.png"
  },
  "/studio-assets/keri/Hair/hair3_14.png": {
    "type": "image/png",
    "etag": "\"1ee69-KLM7I+1VnL/AS99n9WVzh0WACIg\"",
    "mtime": "2026-10-01T12:43:07.343Z",
    "size": 126569,
    "path": "../public/studio-assets/keri/Hair/hair3_14.png"
  },
  "/studio-assets/keri/Hair/hair3_15.png": {
    "type": "image/png",
    "etag": "\"1f618-XgT8GTzpruH/jwZ1oeGaAAoL8Ow\"",
    "mtime": "2026-10-01T12:43:07.345Z",
    "size": 128536,
    "path": "../public/studio-assets/keri/Hair/hair3_15.png"
  },
  "/studio-assets/keri/Hair/hair3_2.png": {
    "type": "image/png",
    "etag": "\"1b274-2pnkrfFgSHpg5R4YxRPWRT70FuQ\"",
    "mtime": "2026-10-01T12:43:07.345Z",
    "size": 111220,
    "path": "../public/studio-assets/keri/Hair/hair3_2.png"
  },
  "/studio-assets/keri/Hair/hair3_3.png": {
    "type": "image/png",
    "etag": "\"1e159-L83QNGakveNJzFKd/irxT/FNN30\"",
    "mtime": "2026-10-01T12:43:07.345Z",
    "size": 123225,
    "path": "../public/studio-assets/keri/Hair/hair3_3.png"
  },
  "/studio-assets/keri/Hair/hair3_4.png": {
    "type": "image/png",
    "etag": "\"1e9b3-PaUg9UK/sl03d0CwoUoPSK1cT88\"",
    "mtime": "2026-10-01T12:43:07.345Z",
    "size": 125363,
    "path": "../public/studio-assets/keri/Hair/hair3_4.png"
  },
  "/studio-assets/keri/Hair/hair3_5.png": {
    "type": "image/png",
    "etag": "\"1a880-VFJqZx1ElT5cjtpx2eIiLhKKTjA\"",
    "mtime": "2026-10-01T12:43:07.345Z",
    "size": 108672,
    "path": "../public/studio-assets/keri/Hair/hair3_5.png"
  },
  "/studio-assets/keri/Hair/hair3_6.png": {
    "type": "image/png",
    "etag": "\"15801-YO96zryYHvI2WHAxsaqFl6pCAbc\"",
    "mtime": "2026-10-01T12:43:07.345Z",
    "size": 88065,
    "path": "../public/studio-assets/keri/Hair/hair3_6.png"
  },
  "/studio-assets/keri/Hair/hair3_7.png": {
    "type": "image/png",
    "etag": "\"13650-xw4JBq0Ba1DGz4RQfgW0dmbUttE\"",
    "mtime": "2026-10-01T12:43:07.352Z",
    "size": 79440,
    "path": "../public/studio-assets/keri/Hair/hair3_7.png"
  },
  "/studio-assets/keri/Hair/hair3_8.png": {
    "type": "image/png",
    "etag": "\"18cd3-2Pl7mk53rqJom13SepIUIVYqTVM\"",
    "mtime": "2026-10-01T12:43:07.354Z",
    "size": 101587,
    "path": "../public/studio-assets/keri/Hair/hair3_8.png"
  },
  "/studio-assets/keri/Hair/hair3_9.png": {
    "type": "image/png",
    "etag": "\"1fd30-OFrBs+ukCXFSxQCBGXpJMulB6To\"",
    "mtime": "2026-10-01T12:43:07.354Z",
    "size": 130352,
    "path": "../public/studio-assets/keri/Hair/hair3_9.png"
  },
  "/studio-assets/keri/Hair/hair4_1.png": {
    "type": "image/png",
    "etag": "\"20bd0-0jNexuxQPYW9oddI+6ioiBafCHg\"",
    "mtime": "2026-10-01T12:43:07.354Z",
    "size": 134096,
    "path": "../public/studio-assets/keri/Hair/hair4_1.png"
  },
  "/studio-assets/keri/Hair/hair4_10.png": {
    "type": "image/png",
    "etag": "\"289fe-ZirEs9nmGzEXGgQOl1GfRL5YQr8\"",
    "mtime": "2026-10-01T12:43:07.354Z",
    "size": 166398,
    "path": "../public/studio-assets/keri/Hair/hair4_10.png"
  },
  "/studio-assets/keri/Hair/hair4_11.png": {
    "type": "image/png",
    "etag": "\"1ab1d-mf/OUwYIt8stA74g5JGpZmT0sIM\"",
    "mtime": "2026-10-01T12:43:07.354Z",
    "size": 109341,
    "path": "../public/studio-assets/keri/Hair/hair4_11.png"
  },
  "/studio-assets/keri/Hair/hair4_12.png": {
    "type": "image/png",
    "etag": "\"23d2b-reqcQ9I9LbIxjbum3BHDan4ehyc\"",
    "mtime": "2026-10-01T12:43:07.354Z",
    "size": 146731,
    "path": "../public/studio-assets/keri/Hair/hair4_12.png"
  },
  "/studio-assets/keri/Hair/hair4_13.png": {
    "type": "image/png",
    "etag": "\"21bb4-uoxTa6MRfrO1EMqGXbgyrg1oNJ4\"",
    "mtime": "2026-10-01T12:43:07.362Z",
    "size": 138164,
    "path": "../public/studio-assets/keri/Hair/hair4_13.png"
  },
  "/studio-assets/keri/Hair/hair4_14.png": {
    "type": "image/png",
    "etag": "\"25d2c-xoZ1xbnT8wO+un63zac7mnc0hB4\"",
    "mtime": "2026-10-01T12:43:07.362Z",
    "size": 154924,
    "path": "../public/studio-assets/keri/Hair/hair4_14.png"
  },
  "/studio-assets/keri/Hair/hair4_15.png": {
    "type": "image/png",
    "etag": "\"25b10-QcRjilb9e103chu9Zm11ikQXKCA\"",
    "mtime": "2026-10-01T12:43:07.362Z",
    "size": 154384,
    "path": "../public/studio-assets/keri/Hair/hair4_15.png"
  },
  "/studio-assets/keri/Hair/hair4_2.png": {
    "type": "image/png",
    "etag": "\"1fb00-ULKh1QeUARgRzSq8Kuvqm/7ZEBk\"",
    "mtime": "2026-10-01T12:43:07.367Z",
    "size": 129792,
    "path": "../public/studio-assets/keri/Hair/hair4_2.png"
  },
  "/studio-assets/keri/Hair/hair4_3.png": {
    "type": "image/png",
    "etag": "\"24c0c-MEfNlwL8jwHe6f00IsnuJ3ivuvc\"",
    "mtime": "2026-10-01T12:43:07.368Z",
    "size": 150540,
    "path": "../public/studio-assets/keri/Hair/hair4_3.png"
  },
  "/studio-assets/keri/Hair/hair4_4.png": {
    "type": "image/png",
    "etag": "\"22f81-SPDO0VW2tCeo+6BVdXSGyvTRJhI\"",
    "mtime": "2026-10-01T12:43:07.369Z",
    "size": 143233,
    "path": "../public/studio-assets/keri/Hair/hair4_4.png"
  },
  "/studio-assets/keri/Hair/hair4_5.png": {
    "type": "image/png",
    "etag": "\"1ea15-6B/TbPG2+k4anvl5qm7AhE+lQB0\"",
    "mtime": "2026-10-01T12:43:07.369Z",
    "size": 125461,
    "path": "../public/studio-assets/keri/Hair/hair4_5.png"
  },
  "/studio-assets/keri/Hair/hair4_6.png": {
    "type": "image/png",
    "etag": "\"18cb8-8WKB7sCjtEeeSrEZ1yQvr1F6Als\"",
    "mtime": "2026-10-01T12:43:07.369Z",
    "size": 101560,
    "path": "../public/studio-assets/keri/Hair/hair4_6.png"
  },
  "/studio-assets/keri/Hair/hair4_7.png": {
    "type": "image/png",
    "etag": "\"157a8-NkbrPdhQpKWDqLKN9YHUw9pYB1U\"",
    "mtime": "2026-10-01T12:43:07.369Z",
    "size": 87976,
    "path": "../public/studio-assets/keri/Hair/hair4_7.png"
  },
  "/studio-assets/keri/Hair/hair4_8.png": {
    "type": "image/png",
    "etag": "\"1ca99-SEnas44N9YZ4qpbtzdC3yjYFfnE\"",
    "mtime": "2026-10-01T12:43:07.369Z",
    "size": 117401,
    "path": "../public/studio-assets/keri/Hair/hair4_8.png"
  },
  "/studio-assets/keri/Hair/hair4_9.png": {
    "type": "image/png",
    "etag": "\"24b75-XalNPxTu2wjqmlpTFeYf72WrpmU\"",
    "mtime": "2026-10-01T12:43:07.376Z",
    "size": 150389,
    "path": "../public/studio-assets/keri/Hair/hair4_9.png"
  },
  "/studio-assets/keri/Hair/hair5_1.png": {
    "type": "image/png",
    "etag": "\"328b6-reh/dEVWajomdz/GAMiL2AmrG4k\"",
    "mtime": "2026-10-01T12:43:07.376Z",
    "size": 207030,
    "path": "../public/studio-assets/keri/Hair/hair5_1.png"
  },
  "/studio-assets/keri/Hair/hair5_10.png": {
    "type": "image/png",
    "etag": "\"2a09a-QEQbxlAydP3cuVRrlZBh8liGbb8\"",
    "mtime": "2026-10-01T12:43:07.376Z",
    "size": 172186,
    "path": "../public/studio-assets/keri/Hair/hair5_10.png"
  },
  "/studio-assets/keri/Hair/hair5_11.png": {
    "type": "image/png",
    "etag": "\"2e3d4-96PqOUAg8DyfPdqKXly1NvfdQtE\"",
    "mtime": "2026-10-01T12:43:07.376Z",
    "size": 189396,
    "path": "../public/studio-assets/keri/Hair/hair5_11.png"
  },
  "/studio-assets/keri/Hair/hair5_12.png": {
    "type": "image/png",
    "etag": "\"25a7e-smQi3M9T55xUTnSL9+dgJ88gCFg\"",
    "mtime": "2026-10-01T12:43:07.382Z",
    "size": 154238,
    "path": "../public/studio-assets/keri/Hair/hair5_12.png"
  },
  "/studio-assets/keri/Hair/hair5_13.png": {
    "type": "image/png",
    "etag": "\"2ae26-OpoRmbr5eVlDvP+nNGGs5x9jQ40\"",
    "mtime": "2026-10-01T12:43:07.384Z",
    "size": 175654,
    "path": "../public/studio-assets/keri/Hair/hair5_13.png"
  },
  "/studio-assets/keri/Hair/hair5_14.png": {
    "type": "image/png",
    "etag": "\"2aaa2-MROiudzQdzdc9loKwK350mh62Do\"",
    "mtime": "2026-10-01T12:43:07.385Z",
    "size": 174754,
    "path": "../public/studio-assets/keri/Hair/hair5_14.png"
  },
  "/studio-assets/keri/Hair/hair5_15.png": {
    "type": "image/png",
    "etag": "\"2acf4-Q9KEBM0J0eMfG5p1c0xKP1wuspM\"",
    "mtime": "2026-10-01T12:43:07.385Z",
    "size": 175348,
    "path": "../public/studio-assets/keri/Hair/hair5_15.png"
  },
  "/studio-assets/keri/Hair/hair5_2.png": {
    "type": "image/png",
    "etag": "\"2d5ae-5AUPfOfQEVwO1P9sYE5sq2S2a+4\"",
    "mtime": "2026-10-01T12:43:07.385Z",
    "size": 185774,
    "path": "../public/studio-assets/keri/Hair/hair5_2.png"
  },
  "/studio-assets/keri/Hair/hair5_3.png": {
    "type": "image/png",
    "etag": "\"2af8a-8U67CTOP4ViMz3sCa32qVq6HIJg\"",
    "mtime": "2026-10-01T12:43:07.391Z",
    "size": 176010,
    "path": "../public/studio-assets/keri/Hair/hair5_3.png"
  },
  "/studio-assets/keri/Hair/hair5_4.png": {
    "type": "image/png",
    "etag": "\"26e43-aUHEWK5eGMn9PbYKmXe7Bss2poQ\"",
    "mtime": "2026-10-01T12:43:07.391Z",
    "size": 159299,
    "path": "../public/studio-assets/keri/Hair/hair5_4.png"
  },
  "/studio-assets/keri/Hair/hair5_5.png": {
    "type": "image/png",
    "etag": "\"22552-7rWqJIp1x2l1NnMxR76HHRzIODg\"",
    "mtime": "2026-10-01T12:43:07.395Z",
    "size": 140626,
    "path": "../public/studio-assets/keri/Hair/hair5_5.png"
  },
  "/studio-assets/keri/Hair/hair5_6.png": {
    "type": "image/png",
    "etag": "\"1de78-ZULSNVtAZjE8P/oao3CoFQOnXjo\"",
    "mtime": "2026-10-01T12:43:07.395Z",
    "size": 122488,
    "path": "../public/studio-assets/keri/Hair/hair5_6.png"
  },
  "/studio-assets/keri/Hair/hair5_7.png": {
    "type": "image/png",
    "etag": "\"1abc0-BWO+Tp1zTni0yPFmyhSVFP+JX14\"",
    "mtime": "2026-10-01T12:43:07.395Z",
    "size": 109504,
    "path": "../public/studio-assets/keri/Hair/hair5_7.png"
  },
  "/studio-assets/keri/Hair/hair5_8.png": {
    "type": "image/png",
    "etag": "\"1ec95-lsXjArV4vd7ryhf+QhAayJ12dew\"",
    "mtime": "2026-10-01T12:43:07.395Z",
    "size": 126101,
    "path": "../public/studio-assets/keri/Hair/hair5_8.png"
  },
  "/studio-assets/keri/Hair/hair5_9.png": {
    "type": "image/png",
    "etag": "\"269f6-Nbdz4Qqy3fbbf5rTe4wpsz0tC0g\"",
    "mtime": "2026-10-01T12:43:07.401Z",
    "size": 158198,
    "path": "../public/studio-assets/keri/Hair/hair5_9.png"
  },
  "/studio-assets/keri/Tops/top1_1.png": {
    "type": "image/png",
    "etag": "\"38a79-2AcqTA1/fmkzGP8XntIFB7NKGv0\"",
    "mtime": "2026-10-01T12:43:07.411Z",
    "size": 232057,
    "path": "../public/studio-assets/keri/Tops/top1_1.png"
  },
  "/studio-assets/keri/Tops/top1_3.png": {
    "type": "image/png",
    "etag": "\"319aa-zecusy85ZOVYvMskuDlhf38NzRs\"",
    "mtime": "2026-10-01T12:43:07.415Z",
    "size": 203178,
    "path": "../public/studio-assets/keri/Tops/top1_3.png"
  },
  "/studio-assets/keri/Tops/top1_2.png": {
    "type": "image/png",
    "etag": "\"3e949-HjCXSEH98xxbU0iUfraumYe9/Tc\"",
    "mtime": "2026-10-01T12:43:07.412Z",
    "size": 256329,
    "path": "../public/studio-assets/keri/Tops/top1_2.png"
  },
  "/studio-assets/keri/Tops/top1_4.png": {
    "type": "image/png",
    "etag": "\"319b7-17nAEsRMYH8yeQotE5ZBf1k6U9k\"",
    "mtime": "2026-10-01T12:43:07.416Z",
    "size": 203191,
    "path": "../public/studio-assets/keri/Tops/top1_4.png"
  },
  "/studio-assets/keri/Tops/top1_5.png": {
    "type": "image/png",
    "etag": "\"34cca-BB5reNuEOoTHi8ZvHGKFFfU3LAk\"",
    "mtime": "2026-10-01T12:43:07.416Z",
    "size": 216266,
    "path": "../public/studio-assets/keri/Tops/top1_5.png"
  },
  "/studio-assets/keri/Tops/top1_6.png": {
    "type": "image/png",
    "etag": "\"36b36-+e8AAfxJ8eKe5PbkGScj/pckRKQ\"",
    "mtime": "2026-10-01T12:43:07.421Z",
    "size": 224054,
    "path": "../public/studio-assets/keri/Tops/top1_6.png"
  },
  "/studio-assets/keri/Tops/top2_1.png": {
    "type": "image/png",
    "etag": "\"40ddf-q5IoqJRMeVoxJHP7LwHxgXJreyw\"",
    "mtime": "2026-10-01T12:43:07.421Z",
    "size": 265695,
    "path": "../public/studio-assets/keri/Tops/top2_1.png"
  },
  "/studio-assets/keri/Tops/top2_2.png": {
    "type": "image/png",
    "etag": "\"3c937-F8QeDn9VUicyj4ojISZOQV4vktY\"",
    "mtime": "2026-10-01T12:43:07.421Z",
    "size": 248119,
    "path": "../public/studio-assets/keri/Tops/top2_2.png"
  },
  "/studio-assets/keri/Tops/top2_3.png": {
    "type": "image/png",
    "etag": "\"3cc75-I5MQBMZnVrgqvMHAyhxRTsDnmiA\"",
    "mtime": "2026-10-01T12:43:07.421Z",
    "size": 248949,
    "path": "../public/studio-assets/keri/Tops/top2_3.png"
  },
  "/studio-assets/keri/Tops/top2_4.png": {
    "type": "image/png",
    "etag": "\"2ea89-RAOOkt8MOnCawVl7FCrSWKTburM\"",
    "mtime": "2026-10-01T12:43:07.429Z",
    "size": 191113,
    "path": "../public/studio-assets/keri/Tops/top2_4.png"
  },
  "/studio-assets/keri/Tops/top2_5.png": {
    "type": "image/png",
    "etag": "\"36a0d-WFnHVi/3wkoGt6b+CdN0nP/L5BA\"",
    "mtime": "2026-10-01T12:43:07.431Z",
    "size": 223757,
    "path": "../public/studio-assets/keri/Tops/top2_5.png"
  },
  "/studio-assets/keri/Tops/top2_6.png": {
    "type": "image/png",
    "etag": "\"3b3b1-Hp/48wAfmVdr40S+BSxTnA++YlU\"",
    "mtime": "2026-10-01T12:43:07.434Z",
    "size": 242609,
    "path": "../public/studio-assets/keri/Tops/top2_6.png"
  },
  "/studio-assets/keri/Tops/top3_1.png": {
    "type": "image/png",
    "etag": "\"2c797-jTxY6i2I17IN5a6GbkZRNcC1I1g\"",
    "mtime": "2026-10-01T12:43:07.436Z",
    "size": 182167,
    "path": "../public/studio-assets/keri/Tops/top3_1.png"
  },
  "/studio-assets/keri/Tops/top3_2.png": {
    "type": "image/png",
    "etag": "\"29f69-9zcYFLsh9pLPFdtp3HQ/GxomLhM\"",
    "mtime": "2026-10-01T12:43:07.436Z",
    "size": 171881,
    "path": "../public/studio-assets/keri/Tops/top3_2.png"
  },
  "/studio-assets/keri/Tops/top3_3.png": {
    "type": "image/png",
    "etag": "\"29621-2yWuIosJdfYyquAU/i31yoxurNo\"",
    "mtime": "2026-10-01T12:43:07.436Z",
    "size": 169505,
    "path": "../public/studio-assets/keri/Tops/top3_3.png"
  },
  "/studio-assets/keri/Tops/top3_4.png": {
    "type": "image/png",
    "etag": "\"1ff5e-DO4JhlSqcxV/g42cWqyOiJ3dVDo\"",
    "mtime": "2026-10-01T12:43:07.436Z",
    "size": 130910,
    "path": "../public/studio-assets/keri/Tops/top3_4.png"
  },
  "/studio-assets/keri/Tops/top3_5.png": {
    "type": "image/png",
    "etag": "\"24df8-Eb+abX64w/oPCwR1ZOqxXihaOk0\"",
    "mtime": "2026-10-01T12:43:07.436Z",
    "size": 151032,
    "path": "../public/studio-assets/keri/Tops/top3_5.png"
  },
  "/studio-assets/keri/Tops/top3_6.png": {
    "type": "image/png",
    "etag": "\"287ee-IlHdM1upRuCzK8jR7WvhcfGoGjY\"",
    "mtime": "2026-10-01T12:43:07.442Z",
    "size": 165870,
    "path": "../public/studio-assets/keri/Tops/top3_6.png"
  },
  "/studio-assets/keri/Tops/top4_1.png": {
    "type": "image/png",
    "etag": "\"17f74-vE7/Cw79+BTz+xH4LG4pNOJugEc\"",
    "mtime": "2026-10-01T12:43:07.442Z",
    "size": 98164,
    "path": "../public/studio-assets/keri/Tops/top4_1.png"
  },
  "/studio-assets/keri/Tops/top4_2.png": {
    "type": "image/png",
    "etag": "\"19d42-4oXmTh0wawbEUjIQzfQ3T8yIpbo\"",
    "mtime": "2026-10-01T12:43:07.442Z",
    "size": 105794,
    "path": "../public/studio-assets/keri/Tops/top4_2.png"
  },
  "/studio-assets/keri/Tops/top4_3.png": {
    "type": "image/png",
    "etag": "\"17bb6-3Y2YZ/iVwCUSXfg9cYHP+zuc1LM\"",
    "mtime": "2026-10-01T12:43:07.445Z",
    "size": 97206,
    "path": "../public/studio-assets/keri/Tops/top4_3.png"
  },
  "/studio-assets/keri/Tops/top4_4.png": {
    "type": "image/png",
    "etag": "\"1b852-C6k5V2lv0SVS5+IP9NDkA/VdDNM\"",
    "mtime": "2026-10-01T12:43:07.446Z",
    "size": 112722,
    "path": "../public/studio-assets/keri/Tops/top4_4.png"
  },
  "/storefront/home/concrete-wall.jpg": {
    "type": "image/jpeg",
    "etag": "\"8b0522-KfCRe4I4mMKjK6np9rYdVTzo8J8\"",
    "mtime": "2026-10-12T10:40:01.412Z",
    "size": 9110818,
    "path": "../public/storefront/home/concrete-wall.jpg"
  },
  "/studio-assets/keri/Tops/top4_5.png": {
    "type": "image/png",
    "etag": "\"1acfc-wigq9EIu6uvGboJhYo1fbla2DYg\"",
    "mtime": "2026-10-01T12:43:07.446Z",
    "size": 109820,
    "path": "../public/studio-assets/keri/Tops/top4_5.png"
  },
  "/studio-assets/keri/Tops/top4_6.png": {
    "type": "image/png",
    "etag": "\"1513d-yN2h59WcS/CaXbCct3Xyjn+yoaM\"",
    "mtime": "2026-10-01T12:43:07.446Z",
    "size": 86333,
    "path": "../public/studio-assets/keri/Tops/top4_6.png"
  },
  "/studio-assets/keri/Tops/top5_1.png": {
    "type": "image/png",
    "etag": "\"21fa3-9Gbaobp0ohCcYYsaK8oWFC1bwvM\"",
    "mtime": "2026-10-01T12:43:07.446Z",
    "size": 139171,
    "path": "../public/studio-assets/keri/Tops/top5_1.png"
  },
  "/studio-assets/keri/Tops/top5_2.png": {
    "type": "image/png",
    "etag": "\"264fe-dkVMAk+9vukEzxTcQmX1a+WjJVA\"",
    "mtime": "2026-10-01T12:43:07.446Z",
    "size": 156926,
    "path": "../public/studio-assets/keri/Tops/top5_2.png"
  },
  "/studio-assets/keri/Tops/top5_3.png": {
    "type": "image/png",
    "etag": "\"259ff-Fn6VmZpaDZ6C08VPBq0Z/TvwI7U\"",
    "mtime": "2026-10-01T12:43:07.446Z",
    "size": 154111,
    "path": "../public/studio-assets/keri/Tops/top5_3.png"
  },
  "/studio-assets/keri/Tops/top5_4.png": {
    "type": "image/png",
    "etag": "\"21641-Emw7Ijpe0Avtghg5zOwHokBIL4I\"",
    "mtime": "2026-10-01T12:43:07.446Z",
    "size": 136769,
    "path": "../public/studio-assets/keri/Tops/top5_4.png"
  },
  "/studio-assets/keri/Tops/top5_5.png": {
    "type": "image/png",
    "etag": "\"182de-81fxAihs30dKzLUCB2rdiNsTLZw\"",
    "mtime": "2026-10-01T12:43:07.446Z",
    "size": 99038,
    "path": "../public/studio-assets/keri/Tops/top5_5.png"
  },
  "/studio-assets/keri/Tops/top5_6.png": {
    "type": "image/png",
    "etag": "\"248b8-ZWr/KKMo15j7E+TLOyBpxLDgDUo\"",
    "mtime": "2026-10-01T12:43:07.446Z",
    "size": 149688,
    "path": "../public/studio-assets/keri/Tops/top5_6.png"
  },
  "/storefront/about/concrete-wall.png": {
    "type": "image/png",
    "etag": "\"e439b7-VsmJdrZWa5QOvPZPPKnz6bxCOi4\"",
    "mtime": "2026-10-13T08:31:00.501Z",
    "size": 14956983,
    "path": "../public/storefront/about/concrete-wall.png"
  }
};

const _DRIVE_LETTER_START_RE = /^[A-Za-z]:\//;
function normalizeWindowsPath(input = "") {
  if (!input) {
    return input;
  }
  return input.replace(/\\/g, "/").replace(_DRIVE_LETTER_START_RE, (r) => r.toUpperCase());
}
const _IS_ABSOLUTE_RE = /^[/\\](?![/\\])|^[/\\]{2}(?!\.)|^[A-Za-z]:[/\\]/;
const _DRIVE_LETTER_RE = /^[A-Za-z]:$/;
const _ROOT_FOLDER_RE = /^\/([A-Za-z]:)?$/;
function cwd() {
  if (typeof process !== "undefined" && typeof process.cwd === "function") {
    return process.cwd().replace(/\\/g, "/");
  }
  return "/";
}
const resolve = function(...arguments_) {
  arguments_ = arguments_.map((argument) => normalizeWindowsPath(argument));
  let resolvedPath = "";
  let resolvedAbsolute = false;
  for (let index = arguments_.length - 1; index >= -1 && !resolvedAbsolute; index--) {
    const path = index >= 0 ? arguments_[index] : cwd();
    if (!path || path.length === 0) {
      continue;
    }
    resolvedPath = `${path}/${resolvedPath}`;
    resolvedAbsolute = isAbsolute(path);
  }
  resolvedPath = normalizeString(resolvedPath, !resolvedAbsolute);
  if (resolvedAbsolute && !isAbsolute(resolvedPath)) {
    return `/${resolvedPath}`;
  }
  return resolvedPath.length > 0 ? resolvedPath : ".";
};
function normalizeString(path, allowAboveRoot) {
  let res = "";
  let lastSegmentLength = 0;
  let lastSlash = -1;
  let dots = 0;
  let char = null;
  for (let index = 0; index <= path.length; ++index) {
    if (index < path.length) {
      char = path[index];
    } else if (char === "/") {
      break;
    } else {
      char = "/";
    }
    if (char === "/") {
      if (lastSlash === index - 1 || dots === 1) ; else if (dots === 2) {
        if (res.length < 2 || lastSegmentLength !== 2 || res[res.length - 1] !== "." || res[res.length - 2] !== ".") {
          if (res.length > 2) {
            const lastSlashIndex = res.lastIndexOf("/");
            if (lastSlashIndex === -1) {
              res = "";
              lastSegmentLength = 0;
            } else {
              res = res.slice(0, lastSlashIndex);
              lastSegmentLength = res.length - 1 - res.lastIndexOf("/");
            }
            lastSlash = index;
            dots = 0;
            continue;
          } else if (res.length > 0) {
            res = "";
            lastSegmentLength = 0;
            lastSlash = index;
            dots = 0;
            continue;
          }
        }
        if (allowAboveRoot) {
          res += res.length > 0 ? "/.." : "..";
          lastSegmentLength = 2;
        }
      } else {
        if (res.length > 0) {
          res += `/${path.slice(lastSlash + 1, index)}`;
        } else {
          res = path.slice(lastSlash + 1, index);
        }
        lastSegmentLength = index - lastSlash - 1;
      }
      lastSlash = index;
      dots = 0;
    } else if (char === "." && dots !== -1) {
      ++dots;
    } else {
      dots = -1;
    }
  }
  return res;
}
const isAbsolute = function(p) {
  return _IS_ABSOLUTE_RE.test(p);
};
const relative = function(from, to) {
  const _from = resolve(from).replace(_ROOT_FOLDER_RE, "$1").split("/");
  const _to = resolve(to).replace(_ROOT_FOLDER_RE, "$1").split("/");
  if (_to[0][1] === ":" && _from[0][1] === ":" && _from[0] !== _to[0]) {
    return _to.join("/");
  }
  const _fromCopy = [..._from];
  for (const segment of _fromCopy) {
    if (_to[0] !== segment) {
      break;
    }
    _from.shift();
    _to.shift();
  }
  return [..._from.map(() => ".."), ..._to].join("/");
};
const dirname = function(p) {
  const segments = normalizeWindowsPath(p).replace(/\/$/, "").split("/").slice(0, -1);
  if (segments.length === 1 && _DRIVE_LETTER_RE.test(segments[0])) {
    segments[0] += "/";
  }
  return segments.join("/") || (isAbsolute(p) ? "/" : ".");
};

function readAsset (id) {
  const serverDir = dirname(fileURLToPath(globalThis._importMeta_.url));
  // Public dirs might be pruned after the build (uploaded to a CDN, sourcemaps
  // stripped), so a manifest entry with no file behind it reads as absent, not broken.
  return promises.readFile(resolve(serverDir, assets[id].path)).catch((error) => {
    if (error?.code !== 'ENOENT') { throw error }
  })
}

const publicAssetBases = {"/crm/pdf/cmaps/":{"maxAge":0},"/crm/pdf/fonts/":{"maxAge":0},"/_nuxt/":{"maxAge":31536000}};

function isPublicAssetURL(id = '') {
  if (assets[id]) {
    return true
  }
  for (const base in publicAssetBases) {
    if (id.startsWith(base)) { return true }
  }
  return false
}

function getAsset (id) {
  return assets[id]
}

const METHODS = /* @__PURE__ */ new Set(["HEAD", "GET"]);
const EncodingMap = { gzip: ".gz", br: ".br" };
const _MP2j2k = eventHandler((event) => {
  if (event.method && !METHODS.has(event.method)) {
    return;
  }
  let id = decodePath(
    withLeadingSlash(withoutTrailingSlash(parseURL(event.path).pathname))
  );
  let asset;
  const encodingHeader = String(
    getRequestHeader(event, "accept-encoding") || ""
  );
  const encodings = [
    ...encodingHeader.split(",").map((e) => EncodingMap[e.trim()]).filter(Boolean).sort(),
    ""
  ];
  for (const encoding of encodings) {
    for (const _id of [id + encoding, joinURL(id, "index.html" + encoding)]) {
      const _asset = getAsset(_id);
      if (_asset) {
        asset = _asset;
        id = _id;
        break;
      }
    }
  }
  if (!asset) {
    if (isPublicAssetURL(id)) {
      removeResponseHeader(event, "Cache-Control");
      throw createError$1({ statusCode: 404 });
    }
    return;
  }
  if (asset.encoding !== void 0) {
    appendResponseHeader(event, "Vary", "Accept-Encoding");
  }
  const ifNotMatch = getRequestHeader(event, "if-none-match") === asset.etag;
  if (ifNotMatch) {
    setResponseStatus(event, 304, "Not Modified");
    return "";
  }
  const ifModifiedSinceH = getRequestHeader(event, "if-modified-since");
  const mtimeDate = new Date(asset.mtime);
  if (ifModifiedSinceH && asset.mtime && new Date(ifModifiedSinceH) >= mtimeDate) {
    setResponseStatus(event, 304, "Not Modified");
    return "";
  }
  if (asset.type && !getResponseHeader(event, "Content-Type")) {
    setResponseHeader(event, "Content-Type", asset.type);
  }
  if (asset.etag && !getResponseHeader(event, "ETag")) {
    setResponseHeader(event, "ETag", asset.etag);
  }
  if (asset.mtime && !getResponseHeader(event, "Last-Modified")) {
    setResponseHeader(event, "Last-Modified", mtimeDate.toUTCString());
  }
  if (asset.encoding && !getResponseHeader(event, "Content-Encoding")) {
    setResponseHeader(event, "Content-Encoding", asset.encoding);
  }
  if (asset.size > 0 && !getResponseHeader(event, "Content-Length")) {
    setResponseHeader(event, "Content-Length", asset.size);
  }
  const data = readAsset(id);
  return typeof data?.then === "function" ? data.then(
    (resolved) => assertAssetData(event, resolved)
  ) : assertAssetData(event, data);
});
function assertAssetData(event, data) {
  if (data === null || data === void 0) {
    removeResponseHeader(event, "Cache-Control");
    throw createError$1({ statusCode: 404 });
  }
  return data;
}

const _SxA8c9 = defineEventHandler(() => {});

const _lazy_SDZWty = () => import('../routes/api/storefront/exchange-rates.get.mjs');
const _lazy_PUtmp1 = () => import('../routes/api/v1/_...path_.mjs');
const _lazy_6FhBPb = () => import('../routes/__health.get.mjs');
const _lazy_VevLzT = () => import('../routes/robots.txt.mjs');
const _lazy_vE7u4U = () => import('../routes/sitemap.xml.mjs');
const _lazy_rEKQrE = () => import('../routes/renderer.mjs').then(function (n) { return n.r; });

const handlers = [
  { route: '', handler: _MP2j2k, lazy: false, middleware: true, method: undefined },
  { route: '/api/storefront/exchange-rates', handler: _lazy_SDZWty, lazy: true, middleware: false, method: "get" },
  { route: '/api/v1/**:path', handler: _lazy_PUtmp1, lazy: true, middleware: false, method: undefined },
  { route: '/__health', handler: _lazy_6FhBPb, lazy: true, middleware: false, method: "get" },
  { route: '/robots.txt', handler: _lazy_VevLzT, lazy: true, middleware: false, method: undefined },
  { route: '/sitemap.xml', handler: _lazy_vE7u4U, lazy: true, middleware: false, method: undefined },
  { route: '/__nuxt_error', handler: _lazy_rEKQrE, lazy: true, middleware: false, method: undefined },
  { route: '/__nuxt_island/**', handler: _SxA8c9, lazy: false, middleware: false, method: undefined },
  { route: '/**', handler: _lazy_rEKQrE, lazy: true, middleware: false, method: undefined }
];

function createNitroApp() {
  const config = useRuntimeConfig();
  const hooks = createHooks();
  const captureError = (error, context = {}) => {
    const promise = hooks.callHookParallel("error", error, context).catch((error_) => {
      console.error("Error while capturing another error", error_);
    });
    if (context.event && isEvent(context.event)) {
      const errors = context.event.context.nitro?.errors;
      if (errors) {
        errors.push({ error, context });
      }
      if (context.event.waitUntil) {
        context.event.waitUntil(promise);
      }
    }
  };
  const h3App = createApp({
    debug: destr(false),
    onError: (error, event) => {
      captureError(error, { event, tags: ["request"] });
      return errorHandler(error, event);
    },
    onRequest: async (event) => {
      event.context.nitro = event.context.nitro || { errors: [] };
      const fetchContext = event.node.req?.__unenv__;
      if (fetchContext?._platform) {
        event.context = {
          _platform: fetchContext?._platform,
          // #3335
          ...fetchContext._platform,
          ...event.context
        };
      }
      if (!event.context.waitUntil && fetchContext?.waitUntil) {
        event.context.waitUntil = fetchContext.waitUntil;
      }
      event.fetch = (req, init) => fetchWithEvent(event, req, init, { fetch: localFetch });
      event.$fetch = (req, init) => fetchWithEvent(event, req, init, {
        fetch: $fetch
      });
      event.waitUntil = (promise) => {
        if (!event.context.nitro._waitUntilPromises) {
          event.context.nitro._waitUntilPromises = [];
        }
        event.context.nitro._waitUntilPromises.push(promise);
        if (event.context.waitUntil) {
          event.context.waitUntil(promise);
        }
      };
      event.captureError = (error, context) => {
        captureError(error, { event, ...context });
      };
      await nitroApp.hooks.callHook("request", event).catch((error) => {
        captureError(error, { event, tags: ["request"] });
      });
    },
    onBeforeResponse: async (event, response) => {
      await nitroApp.hooks.callHook("beforeResponse", event, response).catch((error) => {
        captureError(error, { event, tags: ["request", "response"] });
      });
    },
    onAfterResponse: async (event, response) => {
      await nitroApp.hooks.callHook("afterResponse", event, response).catch((error) => {
        captureError(error, { event, tags: ["request", "response"] });
      });
    }
  });
  const router = createRouter({
    preemptive: true
  });
  const nodeHandler = toNodeListener(h3App);
  const localCall = (aRequest) => b(
    nodeHandler,
    aRequest
  );
  const localFetch = (input, init) => {
    if (!input.toString().startsWith("/")) {
      return globalThis.fetch(input, init);
    }
    return C(
      nodeHandler,
      input,
      init
    ).then((response) => normalizeFetchResponse(response));
  };
  const $fetch = createFetch({
    fetch: localFetch,
    Headers: Headers$1,
    defaults: { baseURL: config.app.baseURL }
  });
  globalThis.$fetch = $fetch;
  h3App.use(createRouteRulesHandler({ localFetch }));
  const hasCacheRules = Object.values(config.nitro.routeRules || {}).some(
    (rule) => rule.cache
  );
  for (const h of handlers) {
    let handler = h.lazy ? lazyEventHandler(h.handler) : h.handler;
    if (h.middleware || !h.route) {
      const middlewareBase = (config.app.baseURL + (h.route || "/")).replace(
        /\/+/g,
        "/"
      );
      h3App.use(middlewareBase, handler);
    } else {
      if (hasCacheRules) {
        handler = withRouteRulesCache(handler);
      }
      router.use(h.route, handler, h.method);
    }
  }
  h3App.use(config.app.baseURL, router.handler);
  const app = {
    hooks,
    h3App,
    router,
    localCall,
    localFetch,
    captureError
  };
  return app;
}
function withRouteRulesCache(handler) {
  const cachedHandlers = /* @__PURE__ */ new Map();
  const _handler = eventHandler((event) => {
    const cacheRule = getRouteCacheRule(event);
    if (!cacheRule) {
      return handler(event);
    }
    const key = JSON.stringify(cacheRule);
    let cachedHandler = cachedHandlers.get(key);
    if (!cachedHandler) {
      cachedHandler = cachedEventHandler(handler, {
        group: "nitro/routes",
        ...cacheRule
      });
      cachedHandlers.set(key, cachedHandler);
    }
    return cachedHandler(event);
  });
  if (handler.__resolve__) {
    _handler.__resolve__ = handler.__resolve__;
  }
  if (handler.__websocket__) {
    _handler.__websocket__ = handler.__websocket__;
  }
  return _handler;
}
function runNitroPlugins(nitroApp2) {
  for (const plugin of plugins) {
    try {
      plugin(nitroApp2);
    } catch (error) {
      nitroApp2.captureError(error, { tags: ["plugin"] });
      throw error;
    }
  }
}
const nitroApp = createNitroApp();
function useNitroApp() {
  return nitroApp;
}
runNitroPlugins(nitroApp);

function defineRenderHandler(render) {
  const runtimeConfig = useRuntimeConfig();
  return eventHandler(async (event) => {
    const nitroApp = useNitroApp();
    const ctx = { event, render, response: void 0 };
    await nitroApp.hooks.callHook("render:before", ctx);
    if (!ctx.response) {
      if (event.path === `${runtimeConfig.app.baseURL}favicon.ico`) {
        setResponseHeader(event, "Content-Type", "image/x-icon");
        return send(
          event,
          "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"
        );
      }
      ctx.response = await ctx.render(event);
      if (!ctx.response) {
        const _currentStatus = getResponseStatus(event);
        setResponseStatus(event, _currentStatus === 200 ? 500 : _currentStatus);
        return send(
          event,
          "No response returned from render handler: " + event.path
        );
      }
    }
    await nitroApp.hooks.callHook("render:response", ctx.response, ctx);
    if (ctx.response.headers) {
      setResponseHeaders(event, ctx.response.headers);
    }
    if (ctx.response.statusCode || ctx.response.statusMessage) {
      setResponseStatus(
        event,
        ctx.response.statusCode,
        ctx.response.statusMessage
      );
    }
    return ctx.response.body;
  });
}

const COOKIE_MAX_AGE_LIMIT = 3456e4;
function endIndex(str, min, len) {
	const index = str.indexOf(";", min);
	return index === -1 ? len : index;
}
function eqIndex(str, min, max) {
	const index = str.indexOf("=", min);
	return index < max ? index : -1;
}
function valueSlice(str, min, max) {
	if (min === max) return "";
	let start = min;
	let end = max;
	do {
		const code = str.charCodeAt(start);
		if (code !== 32 && code !== 9) break;
	} while (++start < end);
	while (end > start) {
		const code = str.charCodeAt(end - 1);
		if (code !== 32 && code !== 9) break;
		end--;
	}
	return str.slice(start, end);
}
const NullObject = /* @__PURE__ */ (() => {
	const C = function() {};
	C.prototype = Object.create(null);
	return C;
})();
function parse(str, options) {
	const obj = new NullObject();
	const len = str.length;
	if (len < 2) return obj;
	const dec = options?.decode || decode;
	const allowMultiple = options?.allowMultiple || false;
	let index = 0;
	do {
		const eqIdx = eqIndex(str, index, len);
		if (eqIdx === -1) break;
		const endIdx = endIndex(str, index, len);
		if (eqIdx > endIdx) {
			index = str.lastIndexOf(";", eqIdx - 1) + 1;
			continue;
		}
		const key = valueSlice(str, index, eqIdx);
		if (options?.filter && !options.filter(key)) {
			index = endIdx + 1;
			continue;
		}
		const val = dec(valueSlice(str, eqIdx + 1, endIdx));
		if (allowMultiple) {
			const existing = obj[key];
			if (existing === void 0) obj[key] = val;
			else if (Array.isArray(existing)) existing.push(val);
			else obj[key] = [existing, val];
		} else if (obj[key] === void 0) obj[key] = val;
		index = endIdx + 1;
	} while (index < len);
	return obj;
}
function decode(str) {
	if (!str.includes("%")) return str;
	try {
		return decodeURIComponent(str);
	} catch {
		return str;
	}
}
const cookieNameRegExp = /^[\u0021-\u003A\u003C\u003E-\u007E]+$/;
const cookieValueRegExp = /^[\u0021-\u003A\u003C-\u007E]*$/;
const domainValueRegExp = /^([.]?[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)([.][a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)*$/i;
const pathValueRegExp = /^[\u0020-\u003A\u003C-\u007E]*$/;
const __toString = Object.prototype.toString;
function serialize(_a0, _a1, _a2) {
	const isObj = typeof _a0 === "object" && _a0 !== null;
	const options = isObj ? _a1 : _a2;
	const stringify = options?.stringify || JSON.stringify;
	const cookie = isObj ? _a0 : {
		..._a2,
		name: _a0,
		value: _a1 == void 0 ? "" : typeof _a1 === "string" ? _a1 : stringify(_a1)
	};
	const enc = options?.encode || encodeURIComponent;
	if (!cookieNameRegExp.test(cookie.name)) throw new TypeError(`argument name is invalid: ${cookie.name}`);
	const value = cookie.value ? enc(cookie.value) : "";
	if (!cookieValueRegExp.test(value)) throw new TypeError(`argument val is invalid: ${cookie.value}`);
	if (!cookie.secure) {
		if (cookie.partitioned) throw new TypeError(`Partitioned cookies must have the Secure attribute`);
		if (cookie.sameSite && String(cookie.sameSite).toLowerCase() === "none") throw new TypeError(`SameSite=None cookies must have the Secure attribute`);
		if (cookie.name.length > 9 && cookie.name.charCodeAt(0) === 95 && cookie.name.charCodeAt(1) === 95) {
			const nameLower = cookie.name.toLowerCase();
			if (nameLower.startsWith("__secure-") || nameLower.startsWith("__host-")) throw new TypeError(`${cookie.name} cookies must have the Secure attribute`);
		}
	}
	if (cookie.name.length > 7 && cookie.name.charCodeAt(0) === 95 && cookie.name.charCodeAt(1) === 95 && cookie.name.toLowerCase().startsWith("__host-")) {
		if (cookie.path !== "/") throw new TypeError(`__Host- cookies must have Path=/`);
		if (cookie.domain) throw new TypeError(`__Host- cookies must not have a Domain attribute`);
	}
	let str = cookie.name + "=" + value;
	if (cookie.maxAge !== void 0) {
		if (!Number.isInteger(cookie.maxAge)) throw new TypeError(`option maxAge is invalid: ${cookie.maxAge}`);
		str += "; Max-Age=" + Math.max(0, Math.min(cookie.maxAge, COOKIE_MAX_AGE_LIMIT));
	}
	if (cookie.domain) {
		if (!domainValueRegExp.test(cookie.domain)) throw new TypeError(`option domain is invalid: ${cookie.domain}`);
		str += "; Domain=" + cookie.domain;
	}
	if (cookie.path) {
		if (!pathValueRegExp.test(cookie.path)) throw new TypeError(`option path is invalid: ${cookie.path}`);
		str += "; Path=" + cookie.path;
	}
	if (cookie.expires) {
		if (!isDate(cookie.expires) || !Number.isFinite(cookie.expires.valueOf())) throw new TypeError(`option expires is invalid: ${cookie.expires}`);
		str += "; Expires=" + cookie.expires.toUTCString();
	}
	if (cookie.httpOnly) str += "; HttpOnly";
	if (cookie.secure) str += "; Secure";
	if (cookie.partitioned) str += "; Partitioned";
	if (cookie.priority) switch (typeof cookie.priority === "string" ? cookie.priority.toLowerCase() : void 0) {
		case "low":
			str += "; Priority=Low";
			break;
		case "medium":
			str += "; Priority=Medium";
			break;
		case "high":
			str += "; Priority=High";
			break;
		default: throw new TypeError(`option priority is invalid: ${cookie.priority}`);
	}
	if (cookie.sameSite) switch (typeof cookie.sameSite === "string" ? cookie.sameSite.toLowerCase() : cookie.sameSite) {
		case true:
		case "strict":
			str += "; SameSite=Strict";
			break;
		case "lax":
			str += "; SameSite=Lax";
			break;
		case "none":
			str += "; SameSite=None";
			break;
		default: throw new TypeError(`option sameSite is invalid: ${cookie.sameSite}`);
	}
	return str;
}
function isDate(val) {
	return __toString.call(val) === "[object Date]";
}
const maxAgeRegExp = /^-?\d+$/;
const _nullProto = /* @__PURE__ */ Object.getPrototypeOf({});
function parseSetCookie(str, options) {
	const len = str.length;
	let _endIdx = len;
	let eqIdx = -1;
	for (let i = 0; i < len; i++) {
		const c = str.charCodeAt(i);
		if (c === 59) {
			_endIdx = i;
			break;
		}
		if (c === 61 && eqIdx === -1) eqIdx = i;
	}
	if (eqIdx >= _endIdx) eqIdx = -1;
	const name = eqIdx === -1 ? "" : _trim(str, 0, eqIdx);
	if (name && name in _nullProto) return void 0;
	let value = eqIdx === -1 ? _trim(str, 0, _endIdx) : _trim(str, eqIdx + 1, _endIdx);
	if (!name && !value) return void 0;
	if (name.length + value.length > 4096) return void 0;
	if (options?.decode !== false) value = _decode(value, options?.decode);
	const setCookie = {
		name,
		value
	};
	let index = _endIdx + 1;
	while (index < len) {
		let endIdx = len;
		let attrEqIdx = -1;
		for (let i = index; i < len; i++) {
			const c = str.charCodeAt(i);
			if (c === 59) {
				endIdx = i;
				break;
			}
			if (c === 61 && attrEqIdx === -1) attrEqIdx = i;
		}
		if (attrEqIdx >= endIdx) attrEqIdx = -1;
		const attr = attrEqIdx === -1 ? _trim(str, index, endIdx) : _trim(str, index, attrEqIdx);
		const val = attrEqIdx === -1 ? void 0 : _trim(str, attrEqIdx + 1, endIdx);
		if (val === void 0 || val.length <= 1024) switch (attr.toLowerCase()) {
			case "httponly":
				setCookie.httpOnly = true;
				break;
			case "secure":
				setCookie.secure = true;
				break;
			case "partitioned":
				setCookie.partitioned = true;
				break;
			case "domain":
				if (val) setCookie.domain = (val.charCodeAt(0) === 46 ? val.slice(1) : val).toLowerCase();
				break;
			case "path":
				setCookie.path = val;
				break;
			case "max-age":
				if (val && maxAgeRegExp.test(val)) setCookie.maxAge = Math.min(Number(val), COOKIE_MAX_AGE_LIMIT);
				break;
			case "expires": {
				if (!val) break;
				const date = new Date(val);
				if (Number.isFinite(date.valueOf())) {
					const maxDate = new Date(Date.now() + COOKIE_MAX_AGE_LIMIT * 1e3);
					setCookie.expires = date > maxDate ? maxDate : date;
				}
				break;
			}
			case "priority": {
				if (!val) break;
				const priority = val.toLowerCase();
				if (priority === "low" || priority === "medium" || priority === "high") setCookie.priority = priority;
				break;
			}
			case "samesite": {
				if (!val) break;
				const sameSite = val.toLowerCase();
				if (sameSite === "lax" || sameSite === "strict" || sameSite === "none") setCookie.sameSite = sameSite;
				else setCookie.sameSite = "lax";
				break;
			}
			default: {
				const attrLower = attr.toLowerCase();
				if (attrLower && !(attrLower in _nullProto)) setCookie[attrLower] = val;
			}
		}
		index = endIdx + 1;
	}
	return setCookie;
}
function _trim(str, start, end) {
	if (start === end) return "";
	let s = start;
	let e = end;
	while (s < e && (str.charCodeAt(s) === 32 || str.charCodeAt(s) === 9)) s++;
	while (e > s && (str.charCodeAt(e - 1) === 32 || str.charCodeAt(e - 1) === 9)) e--;
	return str.slice(s, e);
}
function _decode(value, decode) {
	if (!decode && !value.includes("%")) return value;
	try {
		return (decode || decodeURIComponent)(value);
	} catch {
		return value;
	}
}

const debug = (...args) => {
};
function GracefulShutdown(server, opts) {
  opts = opts || {};
  const options = Object.assign(
    {
      signals: "SIGINT SIGTERM",
      timeout: 3e4,
      development: false,
      forceExit: true,
      onShutdown: (signal) => Promise.resolve(signal),
      preShutdown: (signal) => Promise.resolve(signal)
    },
    opts
  );
  let isShuttingDown = false;
  const connections = {};
  let connectionCounter = 0;
  const secureConnections = {};
  let secureConnectionCounter = 0;
  let failed = false;
  let finalRun = false;
  function onceFactory() {
    let called = false;
    return (emitter, events, callback) => {
      function call() {
        if (!called) {
          called = true;
          return Reflect.apply(callback, this, arguments);
        }
      }
      for (const e of events) {
        emitter.on(e, call);
      }
    };
  }
  const signals = options.signals.split(" ").map((s) => s.trim()).filter((s) => s.length > 0);
  const once = onceFactory();
  once(process, signals, (signal) => {
    debug("received shut down signal", signal);
    shutdown(signal).then(() => {
      if (options.forceExit) {
        process.exit(failed ? 1 : 0);
      }
    }).catch((error) => {
      debug("server shut down error occurred", error);
      process.exit(1);
    });
  });
  function isFunction(functionToCheck) {
    const getType = Object.prototype.toString.call(functionToCheck);
    return /^\[object\s([A-Za-z]+)?Function]$/.test(getType);
  }
  function destroy(socket, force = false) {
    if (socket._isIdle && isShuttingDown || force) {
      socket.destroy();
      if (socket.server instanceof http.Server) {
        delete connections[socket._connectionId];
      } else {
        delete secureConnections[socket._connectionId];
      }
    }
  }
  function destroyAllConnections(force = false) {
    debug("Destroy Connections : " + (force ? "forced close" : "close"));
    let counter = 0;
    let secureCounter = 0;
    for (const key of Object.keys(connections)) {
      const socket = connections[key];
      const serverResponse = socket._httpMessage;
      if (serverResponse && !force) {
        if (!serverResponse.headersSent) {
          serverResponse.setHeader("connection", "close");
        }
      } else {
        counter++;
        destroy(socket);
      }
    }
    debug("Connections destroyed : " + counter);
    debug("Connection Counter    : " + connectionCounter);
    for (const key of Object.keys(secureConnections)) {
      const socket = secureConnections[key];
      const serverResponse = socket._httpMessage;
      if (serverResponse && !force) {
        if (!serverResponse.headersSent) {
          serverResponse.setHeader("connection", "close");
        }
      } else {
        secureCounter++;
        destroy(socket);
      }
    }
    debug("Secure Connections destroyed : " + secureCounter);
    debug("Secure Connection Counter    : " + secureConnectionCounter);
  }
  server.on("request", (req, res) => {
    req.socket._isIdle = false;
    if (isShuttingDown && !res.headersSent) {
      res.setHeader("connection", "close");
    }
    res.on("finish", () => {
      req.socket._isIdle = true;
      destroy(req.socket);
    });
  });
  server.on("connection", (socket) => {
    if (isShuttingDown) {
      socket.destroy();
    } else {
      const id = connectionCounter++;
      socket._isIdle = true;
      socket._connectionId = id;
      connections[id] = socket;
      socket.once("close", () => {
        delete connections[socket._connectionId];
      });
    }
  });
  server.on("secureConnection", (socket) => {
    if (isShuttingDown) {
      socket.destroy();
    } else {
      const id = secureConnectionCounter++;
      socket._isIdle = true;
      socket._connectionId = id;
      secureConnections[id] = socket;
      socket.once("close", () => {
        delete secureConnections[socket._connectionId];
      });
    }
  });
  process.on("close", () => {
    debug("closed");
  });
  function shutdown(sig) {
    function cleanupHttp() {
      destroyAllConnections();
      debug("Close http server");
      return new Promise((resolve, reject) => {
        server.close((err) => {
          if (err) {
            return reject(err);
          }
          return resolve(true);
        });
      });
    }
    debug("shutdown signal - " + sig);
    if (options.development) {
      debug("DEV-Mode - immediate forceful shutdown");
      return process.exit(0);
    }
    function finalHandler() {
      if (!finalRun) {
        finalRun = true;
        if (options.finally && isFunction(options.finally)) {
          debug("executing finally()");
          options.finally();
        }
      }
      return Promise.resolve();
    }
    function waitForReadyToShutDown(totalNumInterval) {
      debug(`waitForReadyToShutDown... ${totalNumInterval}`);
      if (totalNumInterval === 0) {
        debug(
          `Could not close connections in time (${options.timeout}ms), will forcefully shut down`
        );
        return Promise.resolve(true);
      }
      const allConnectionsClosed = Object.keys(connections).length === 0 && Object.keys(secureConnections).length === 0;
      if (allConnectionsClosed) {
        debug("All connections closed. Continue to shutting down");
        return Promise.resolve(false);
      }
      debug("Schedule the next waitForReadyToShutdown");
      return new Promise((resolve) => {
        setTimeout(() => {
          resolve(waitForReadyToShutDown(totalNumInterval - 1));
        }, 250);
      });
    }
    if (isShuttingDown) {
      return Promise.resolve();
    }
    debug("shutting down");
    return options.preShutdown(sig).then(() => {
      isShuttingDown = true;
      cleanupHttp();
    }).then(() => {
      const pollIterations = options.timeout ? Math.round(options.timeout / 250) : 0;
      return waitForReadyToShutDown(pollIterations);
    }).then((force) => {
      debug("Do onShutdown now");
      if (force) {
        destroyAllConnections(force);
      }
      return options.onShutdown(sig);
    }).then(finalHandler).catch((error) => {
      const errString = typeof error === "string" ? error : JSON.stringify(error);
      debug(errString);
      failed = true;
      throw errString;
    });
  }
  function shutdownManual() {
    return shutdown("manual");
  }
  return shutdownManual;
}

function getGracefulShutdownConfig() {
  return {
    disabled: !!process.env.NITRO_SHUTDOWN_DISABLED,
    signals: (process.env.NITRO_SHUTDOWN_SIGNALS || "SIGTERM SIGINT").split(" ").map((s) => s.trim()),
    timeout: Number.parseInt(process.env.NITRO_SHUTDOWN_TIMEOUT || "", 10) || 3e4,
    forceExit: !process.env.NITRO_SHUTDOWN_NO_FORCE_EXIT
  };
}
function setupGracefulShutdown(listener, nitroApp) {
  const shutdownConfig = getGracefulShutdownConfig();
  if (shutdownConfig.disabled) {
    return;
  }
  GracefulShutdown(listener, {
    signals: shutdownConfig.signals.join(" "),
    timeout: shutdownConfig.timeout,
    forceExit: shutdownConfig.forceExit,
    onShutdown: async () => {
      await new Promise((resolve) => {
        const timeout = setTimeout(() => {
          console.warn("Graceful shutdown timeout, force exiting...");
          resolve();
        }, shutdownConfig.timeout);
        nitroApp.hooks.callHook("close").catch((error) => {
          console.error(error);
        }).finally(() => {
          clearTimeout(timeout);
          resolve();
        });
      });
    }
  });
}

export { withTrailingSlash as $, NUXT_NO_SCRIPTS_PATTERNS as A, relative as B, joinURL as C, NUXT_PAGE_PATTERNS as D, getQuery as E, appHead as F, appComponentHead as G, NUXT_SSR_STREAMING as H, renderSSRHeadOptions as I, defineRenderHandler as J, toRequestEvent as K, klona as L, parse as M, NUXT_PRERENDER_NO_SSR_ROUTES as N, parseSetCookie as O, getRequestHeader as P, splitCookiesString as Q, getResponseHeader as R, isEqual as S, getCookie as T, parseURL as U, decodePath as V, isScriptProtocol as W, serialize as X, hasProtocol as Y, stringifyParsedURL as Z, sanitizeStatusCode as _, trapUnhandledNodeErrors as a, withoutTrailingSlash as a0, $fetch as a1, setCookie as a2, deleteCookie as a3, defu as a4, useNitroApp as b, defineCachedEventHandler as c, destr as d, createError$1 as e, defineEventHandler as f, getRequestURL as g, setResponseHeader as h, setHeader as i, joinRelativeURL as j, appSpaLoaderTag as k, appSpaLoaderAttrs as l, appRootTag as m, appRootAttrs as n, toPortableEvent as o, proxyRequest as p, getRouteRules as q, appId as r, setupGracefulShutdown as s, toNodeListener as t, useRuntimeConfig as u, createHead as v, writeEarlyHints as w, unheadOptions as x, appTeleportTag as y, appTeleportAttrs as z };
//# sourceMappingURL=nitro.mjs.map
