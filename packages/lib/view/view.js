// lib/view/view.js, DOM
// _@ts-check

/**
@typedef {import('../core/core.js').Scalar} Scalar;
@typedef {import('../core/core.js').PlainObject} PlainObject;
@typedef {typeof globalThis & Window & WorkerGlobalScope} ViewContext;
@typedef {{
  moduleName: string;
  load: string;
  locale: string;
  theme: string;
  expose?: boolean;
}} ViewConfig;
*/

import {
  environ, callFetch, mdToHtml, UrlFun,
} from '../core/core.js';

export * from '../core/core.js';

/**
Quick HTML selection and manipulation methods.
They can also be copied inside pure independent functions.
*/

export const ge = (id) => document.getElementById(id);
export const gt = (tag, el = document) => el?.getElementsByTagName?.(tag);
export const qs = (sel, el = document) => { try { return el?.querySelector?.(sel); } catch {} };
export const qa = (sel, el = document) => { try { return el?.querySelectorAll?.(sel); } catch {} };

export const appendHtml = (parent, html) => parent?.insertAdjacentHTML?.('beforeend', html);
export const prependHtml = (parent, html) => parent?.insertAdjacentHTML?.('afterbegin', html);
export const replaceHtml = (parent, html) => { if (parent) parent.innerHTML = html; };
export const insertHtmlBefore = (elem, html) => elem?.insertAdjacentHTML?.('beforebegin', html);
export const insertHtmlAfter = (elem, html) => elem?.insertAdjacentHTML?.('afterend', html);

/* * */

/**
Loads CSS code from a URL `href`, or from a given text, if `code` is not null.
The `href` is also used to construct the element's `id` and replace the style
previously loaded from the same resource.
If `keep` is true, the `id` is made unique, so the style will not be replaced
in further loads from the same resource.
*/
export const loadStyle = (href, code = null, keep = false) => {
  const id = new URL(href ?? '', location).pathname + (keep ? `-${Date.now()}` : '');
  let style = document.getElementById(id); style?.remove();
  if (code) { style = document.createElement('style'); style.textContent = code; }
  else { style = document.createElement('link'); style.rel = 'stylesheet'; style.href = href; }
  style.id = id; document.head.appendChild(style);
  return style;
};

/**
Loads and runs a script from a URL if `src` is defined,
or from an optional `code` otherwise.
*/
export const loadScript = (src, code = null, type = null) => {
  const script = document.createElement('script');
  script.type = type ?? 'application/javascript';
  src ? (script.src = src) : (script.textContent = code ?? '');
  document.head.appendChild(script); script.remove();
  return script;
};

/**
Inserts content into an HTML element, document.body by default.
Position is 'beforeend', 'afterbegin', 'beforebegin', 'afterend', or '' (default) to replace content.
New scripts in the content are also loaded and run, unless `norun` is true.
*/
export const insertHtml = (html, elem = document.body, position = '', norun = false) => {
  html = ((text) => {
    const ind = text.search(/<\/head>/i); if (ind < 0) return text;
    const div = document.createElement('div'), tag = '</head>';
    div.insertAdjacentHTML('beforeend', text.slice(0, ind));
    div.replaceChildren(...div.querySelectorAll('script, style, link'));
    div.insertAdjacentHTML('beforeend', text.slice(ind + tag.length));
    return div.innerHTML;
  })(html ?? '');
  if (!['beforeend', 'afterbegin', 'beforebegin', 'afterend'].includes(position)) position = '';
  const getScripts = norun ? (_) => [] : (el) => [...el.getElementsByTagName('script')];
  const scripts = getScripts(elem);
  position ? elem.insertAdjacentHTML(position, html) : (elem.innerHTML = html);
  getScripts(elem).forEach(
    (script) => !scripts.includes(script) && loadScript(script.src, script.textContent, script.type)
  );
};

/**
Loads content from a `url` and inserts it into an HTML parent element.
New scripts in the content are also loaded and run, unless `norun` is true.
@param {string} url @param {HTMLElement} [elem] @param {string} [position] @param {boolean} [norun]
@return {Promise<any>}
*/
export const loadHtml = (url, elem, position, norun) => {
  const cb = ({ url, content, error }) => {
    url = UrlFun.closeDirUrl(url); content ??= '';
    content = `\n<!--loadHtml "${url}" "${content.length} C" "${error ?? ''}"-->\n`
      + UrlFun.rebaseHtml(/[^?#]+\.md([?#]|$)/i.test(url) ? mdToHtml(content) : content, url)
      + `\n<!--/loadHtml-->\n`;
    insertHtml(content, elem, position, norun);
  };
  return callFetch(url, { resolver: 'text' }).then(
    (content) => cb({ url, content }),
    (error) => cb({ url, error }),
  );
};

/* * */

/**
Returns the current view size rank, based on a viewport width and height.
The chosen rank thresholds are practical heuristic intermediates in logical pixels.
Some devices may overlap the defined ranges.
Numeric ranks allow layouts to fit across a range of size types.
0: null (no display, cli)
1: mini (watch)
2: small (phone)
3: medium (tablet)
4: large (desktop)
5: ultra (ultra large desktop, spatial display)
*/
export const getViewSizeRank = (width, height) => {
  let size = height * 16 / 9; if (size > width) { size = width; }
  return !size || size < 0 ? 0
    : size < 300 ? 1 : size < 1000 ? 2 : size < 1500 ? 3 : size < 2500 ? 4 : 5;
};

/**
Returns the container size rank for an element, window or screen.
Based on the container's width and height logical pixels (implicit pixel ratio).
*/
export const getContainerSizeRank = (container) => getViewSizeRank(
  container.clientWidth ?? container.innerWidth ?? container.width ?? NaN,
  container.clientHeight ?? container.innerHeight ?? container.height ?? NaN,
);

/* * */

/**
CSS functionality.
Usage:
`CSSUtils.setCssTheme('dark')`, `CSSUtils.toggleCssTheme()`,
`const dbS = CSSUtils.getElementStyle(document.body); dbS.set('opacity', '0'); dbS.add('fade-in');`
```
const varValue = CSSUtils.getCssVariable('var-name');
CSSUtils.setCssVariable('var-name', varValue.replace('-light-', '-dark-'));
```
*/
export const CSSUtils = (() => {
  const typename = 'CSSUtils';
  const registry = {};

  const buildRegistry = (theme, themes) => {
    /** @type {{ rules: object[], variables: object, themes: string[], theme: string }} */
    const reg = { rules: [], variables: {}, themes: [], theme };
    const sheets = [...document.styleSheets];
    sheets.forEach((sheet) => {
      reg.rules.push(...[...sheet.cssRules]);
      reg.rules.forEach((rule) => {
        for (let i = 0; i < (rule.style?.length ?? 0); i++) {
          const style = rule.style[i];
          if (!style.startsWith('--')) { continue; }
          reg.variables[style] = rule; // last rule wins the cascade
          reg.themes.length < themes.length && themes.forEach((theme) => {
            !reg.themes.includes(theme) && style.includes(`-${theme}-`) && reg.themes.push(theme);
          });
        }
      });
    });
    return reg;
  };

  const clear = (o) => Object.keys(o ?? {}).forEach((k) => delete o[k]);

  const updateRegistry = (
    theme = registry.theme || 'theme',
    themes = registry.themes?.length ? registry.themes : ['light', 'dark'],
  ) => { clear(registry); Object.assign(registry, buildRegistry(theme, themes)); };

  const initRegistry = () => (!registry.themes?.length || !registry.theme) && updateRegistry();

  /** @param {string} name, @param {HTMLElement | CSSStyleDeclaration} style */
  const getCssVariable = (name, style, pseudo = '') => {
    style ??= document.documentElement;
    if ('attributes' in style) { style = getComputedStyle(style, pseudo); }
    return ('style' in style ? style.style : style).getPropertyValue(name);
  };

  /** @param {string} name, @param {string} value, @param {HTMLElement | CSSStyleDeclaration} style */
  const setCssVariable = (name, value, style, priority = '') => {
    style ??= document.documentElement;
    ('style' in style ? style.style : style).setProperty(name, value ?? '', priority);
  };

  /** @param {HTMLElement} element */
  const getElementStyle = (element, pseudo = '') => {
    const style = element.style, classes = element.classList;
    const computed = getComputedStyle(element, pseudo), map = element.computedStyleMap?.();
    const get = (prop) => computed[prop];
    const set = (prop, value, priority = '') => style.setProperty(prop, value ?? '', priority);
    const del = (prop) => style.removeProperty(prop);
    const add = (...names) => classes.add(...names);
    const remove = (...names) => classes.remove(...names);
    const update = (...props) => props.forEach((prop) => set(prop, get(prop)));
    const replace = (oldNames, newNames) => {
      remove(...oldNames?.split ? [oldNames] : oldNames ?? []);
      add(...newNames?.split ? [newNames] : newNames ?? []);
    };
    return { computed, map, get, set, del, add, remove, update, replace };
  };

  /** @param {string} name, @param {HTMLElement | CSSStyleDeclaration} style */
  const getCssStyleVariable = (name, style) =>
    document.documentElement.style.getPropertyValue(name) || getCssVariable(name, style);

  const toggleCssTheme = (themeIndex = -1) => {
    initRegistry();
    const regTheme = `-${registry.theme}-`, variables = Object.entries(registry.variables);
    const themeVariable = variables.find(([k, v]) => k.includes(regTheme)) ?? [];
    const themeValue = getCssStyleVariable(themeVariable[0], themeVariable[1]);
    let currentIndex = registry.themes.findIndex((theme) => themeValue.includes(`-${theme}-`));
    if (currentIndex < 0) { currentIndex = 0; }
    const valueSearch = `-${registry.themes[currentIndex]}-`;
    if (themeIndex < 0) { themeIndex = Math.max(currentIndex - themeIndex, 0); }
    themeIndex %= registry.themes.length;
    if (themeIndex === currentIndex) { return; }
    const valueReplacer = `-${registry.themes[themeIndex]}-`;
    variables.forEach(([varName, varRule]) => {
      if (!varName.includes(regTheme)) { return; }
      const currentValue = getCssStyleVariable(varName, varRule);
      const newValue = currentValue.replace(valueSearch, valueReplacer);
      setCssVariable(varName, newValue);
    });
  };

  const setCssTheme = (theme = '') => {
    initRegistry();
    const themeIndex = registry.themes?.indexOf(theme);
    themeIndex > -1 && toggleCssTheme(themeIndex);
  };

  const getCssTheme = () => {
    initRegistry();
    const themeVariable = Object.entries(registry.variables ?? {})
      .find(([k, v]) => k.includes(`-${registry.theme}-`)) ?? [];
    const themeValue = getCssStyleVariable(themeVariable[0], themeVariable[1]);
    return registry.themes?.find((theme) => themeValue?.includes(`-${theme}-`)) ?? '';
  };

  /** public static members */
  const members = {
    typename, registry, updateRegistry, toggleCssTheme, setCssTheme, getCssTheme,
    getCssVariable, setCssVariable, getElementStyle,
  };

  return Object.freeze(members);
})();

/* * */

/** Event key modifiers. @param {KeyboardEvent | MouseEvent | TouchEvent} ev */
export const getModifierKeys = (ev) => ({
  shift: ev.shiftKey, alt: ev.altKey, primary: environ.os === 'mac' ? ev.metaKey : ev.ctrlKey,
});

/** Change the URL search parameters. `null` values remove the parameter. */
export const setUrlParams = (obj) => {
  if (!window || !obj) { return; }
  const url = new URL(window.location);
  for (const k in obj) obj[k] == null ? url.searchParams.delete(k) : url.searchParams.set(k, obj[k]);
  window.history.replaceState(null, '', url);
};

/** Saves content to a local file. Browser-specific behaviour. Call from a user interaction event handler. */
export const saveToLocal = (content = '', filename = 'content.txt', type = 'text/plain;charset=utf-8;') => {
  content = new Blob([content], { type });
  const link = document.createElement('a'), url = URL.createObjectURL(content);
  link.setAttribute('href', url); link.setAttribute('download', filename); // link.style.visibility = 'hidden';
  document.body.appendChild(link); link.click(); document.body.removeChild(link); URL.revokeObjectURL(url);
};

/** Copy content to clipboard. Call from a user interaction event handler. */
export const copyToClipboard = async (content = '') => {
  try { await navigator.clipboard.writeText(content); } catch {}
};

/* * */
