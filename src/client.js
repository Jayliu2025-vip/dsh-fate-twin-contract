window.__ModuleLoader__.load({
  id: 'dsh-fate-twin-contract',
  factory: () => {
    'use strict';

    var module = { exports: {} };
    var exports = module.exports;
    var BODY_ATTR = 'data-dsh-fate-twin-contract';
    var STYLE_ID = 'dsh-fate-twin-contract-style';
    var SKIN_TITLE = 'Twin Contract · DeepSeek Harness';
    var CSS = __THEME_CSS__;
    var generation = 0;
    var activeOwner = null;
    var activeStyle = null;
    var baselineTitle = null;

    function logApplyError(error) {
      if (typeof console !== 'undefined' && console.error) {
        console.error('[dsh-fate-twin-contract] apply failed', error);
      }
    }

    function isOwnedStyle(node) {
      return !!(
        node &&
          String(node.tagName).toUpperCase() === 'STYLE' &&
          node.dataset &&
          node.dataset.plugin === 'dsh-fate-twin-contract' &&
          typeof node.dataset.owner === 'string' &&
          node.dataset.owner.trim()
      );
    }

    function apply(ctx) {
      if (
        !ctx ||
        typeof ctx.effect !== 'function' ||
        typeof window === 'undefined' ||
        !window.document ||
        !window.document.head ||
        !window.document.body
      ) {
        return;
      }

      var document = window.document;
      var staleStyle = document.getElementById(STYLE_ID);
      if (staleStyle && !isOwnedStyle(staleStyle)) return;

      generation += 1;
      var owner = 'dsh-fate-twin-contract:' + generation;
      var previousOwner = activeOwner;
      var previousStyle = activeStyle;
      var previousBodyOwner = document.body.getAttribute(BODY_ATTR);
      var previousTitle = document.title;
      var nextBaseline =
        previousOwner && previousTitle === SKIN_TITLE
          ? baselineTitle
          : previousTitle;
      var style = null;

      function cleanup() {
        if (activeOwner !== owner) return;

        var ownsBody = document.body.getAttribute(BODY_ATTR) === owner;
        if (
          activeStyle === style &&
          style &&
          style.isConnected &&
          style.dataset &&
          style.dataset.owner === owner
        ) {
          style.remove();
        }

        if (ownsBody) {
          document.body.removeAttribute(BODY_ATTR);
        }

        if (ownsBody && document.title === SKIN_TITLE) {
          document.title = nextBaseline;
        }

        activeOwner = null;
        activeStyle = null;
        baselineTitle = null;
      }

      try {
        style = document.createElement('style');
        style.id = STYLE_ID;
        style.dataset.plugin = 'dsh-fate-twin-contract';
        style.dataset.owner = owner;
        style.textContent = CSS;

        ctx.effect(function () {
          return cleanup;
        }, 'dsh-fate-twin-contract: scoped visual layer');
      } catch (error) {
        if (
          style &&
          style.isConnected &&
          style.dataset &&
          style.dataset.owner === owner
        ) {
          style.remove();
        }
        logApplyError(error);
        return;
      }

      try {
        document.head.appendChild(style);
        document.body.setAttribute(BODY_ATTR, owner);
        document.title = SKIN_TITLE;
        if (staleStyle && staleStyle !== style) staleStyle.remove();

        activeOwner = owner;
        activeStyle = style;
        baselineTitle = nextBaseline;
      } catch (error) {
        if (
          style.isConnected &&
          style.dataset &&
          style.dataset.owner === owner
        ) {
          style.remove();
        }

        if (document.body.getAttribute(BODY_ATTR) === owner) {
          if (previousBodyOwner === null) {
            document.body.removeAttribute(BODY_ATTR);
          } else {
            document.body.setAttribute(BODY_ATTR, previousBodyOwner);
          }
        }

        if (document.title === SKIN_TITLE) document.title = previousTitle;

        activeOwner = previousOwner;
        activeStyle = previousStyle;
        if (
          staleStyle &&
          document.getElementById(STYLE_ID) !== staleStyle
        ) {
          document.head.appendChild(staleStyle);
        }

        logApplyError(error);
      }
    }

    exports.apply = apply;
    exports.inject = [];
    return module.exports;
  },
});
