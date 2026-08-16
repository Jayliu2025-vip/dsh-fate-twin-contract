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

      generation += 1;
      var owner = 'dsh-fate-twin-contract:' + generation;
      var document = window.document;
      var originalTitle = document.title;
      var style = null;

      function cleanup() {
        if (
          style &&
          style.isConnected &&
          style.dataset &&
          style.dataset.owner === owner
        ) {
          style.remove();
        }

        if (document.body.getAttribute(BODY_ATTR) === owner) {
          document.body.removeAttribute(BODY_ATTR);
        }

        if (document.title === SKIN_TITLE) {
          document.title = originalTitle;
        }
      }

      try {
        var staleStyle = document.getElementById(STYLE_ID);
        if (staleStyle) staleStyle.remove();

        style = document.createElement('style');
        style.id = STYLE_ID;
        style.dataset.plugin = 'dsh-fate-twin-contract';
        style.dataset.owner = owner;
        style.textContent = CSS;
        document.head.appendChild(style);
        document.body.setAttribute(BODY_ATTR, owner);
        document.title = SKIN_TITLE;

        ctx.effect(function () {
          return cleanup;
        }, 'dsh-fate-twin-contract: scoped visual layer');
      } catch (error) {
        cleanup();
        if (typeof console !== 'undefined' && console.error) {
          console.error('[dsh-fate-twin-contract] apply failed', error);
        }
      }
    }

    exports.apply = apply;
    exports.inject = [];
    return module.exports;
  },
});
