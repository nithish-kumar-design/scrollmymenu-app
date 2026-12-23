'use strict';
// The few line icons the portal uses, as inline pictures that take the colour of the text around them.
(function (root) {
  // Soft, rounded outline icons in the style of Instagram's: round ends and corners, one even line weight.
  var P = {
    download: 'M12 4v11M7.5 11l4.5 4.5 4.5-4.5M5 15.5V17a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3v-1.5',
    upload: 'M12 16V5M7.5 9.5L12 5l4.5 4.5M5 15.5V17a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3v-1.5',
    share: 'M20.6 3.4L10.4 13.6M20.6 3.4l-6.2 17.2a.6.6 0 0 1-1.1.05l-2.9-6.95-6.95-2.9a.6.6 0 0 1 .05-1.1L20.6 3.4z',
    edit: 'M12.5 4H8a4 4 0 0 0-4 4v8a4 4 0 0 0 4 4h8a4 4 0 0 0 4-4v-4.5M17.2 3.9a2.1 2.1 0 0 1 2.9 2.9l-8 8-3.7 1 1-3.7 7.8-8.2z',
    logout: 'M9.5 4H8a4 4 0 0 0-4 4v8a4 4 0 0 0 4 4h1.5M15 8l4 4-4 4M19 12H9.5',
    back: 'M15 5l-7 7 7 7',
    grip: 'M5 8h14M5 12h14M5 16h14',
    next: 'M9 5l7 7-7 7',
    trash: 'M5 7h14M9.5 7V5.6A1.6 1.6 0 0 1 11.1 4h1.8a1.6 1.6 0 0 1 1.6 1.6V7M6.5 7l.7 11a2.5 2.5 0 0 0 2.5 2.3h4.6a2.5 2.5 0 0 0 2.5-2.3L17.5 7M10 11v5M14 11v5',
    up: 'M6 14.5l6-6 6 6',
    down: 'M6 9.5l6 6 6-6',
    plus: 'M12 5v14M5 12h14',
    eye: 'M2.6 12C4.5 8 8 5.8 12 5.8s7.5 2.2 9.4 6.2c-1.9 4-5.4 6.2-9.4 6.2S4.5 16 2.6 12zM12 14.8a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6z',
    move: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7zM8.5 13h7M13 10.5l2.5 2.5-2.5 2.5',
    camera: 'M6.5 7.2l.8-1.3A2.5 2.5 0 0 1 9.4 4.7h5.2a2.5 2.5 0 0 1 2.1 1.2l.8 1.3H18A3 3 0 0 1 21 10.2V17a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3v-6.8a3 3 0 0 1 3-3h.5zM12 16.8a3.4 3.4 0 1 0 0-6.8 3.4 3.4 0 0 0 0 6.8z',
    copy: 'M9 9h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2zM15 9V7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h1',
    check: 'M5 12.5l4.5 4.5L19 7.5',
    qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2.5v2.5H14zM17.5 17.5H20V20h-2.5zM20 14v.5M14 20h.5',
    search: 'M10.8 18a7.2 7.2 0 1 0 0-14.4 7.2 7.2 0 0 0 0 14.4zM16 16l4.5 4.5',
    more: 'M6 12h.01M12 12h.01M18 12h.01',
    list: 'M10 6.5h10M10 12h10M10 17.5h10M4 6.6l1.2 1.2 2.2-2.4M4 12.1l1.2 1.2 2.2-2.4M4 17.6l1.2 1.2 2.2-2.4',
    tag: 'M3.2 12.3V4.6a1.4 1.4 0 0 1 1.4-1.4h7.7l8.5 8.5a1.6 1.6 0 0 1 0 2.3l-6.8 6.8a1.6 1.6 0 0 1-2.3 0zM8 8h.01',
    chat: 'M20 12a7.5 7.5 0 0 1-11 6.6L4 20l1.4-4.6A7.5 7.5 0 1 1 20 12z',
    gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 3v2.5M12 18.500V21M3 12h2.500M18.500 12H21M5.600 5.600l1.800 1.800M16.600 16.600l1.800 1.800M5.600 18.400l1.800-1.800M16.600 7.400l1.800-1.800',
    lock: 'M6.5 11h11A1.5 1.5 0 0 1 19 12.5v6a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 18.5v-6A1.5 1.5 0 0 1 6.500 11zM8 11V8a4 4 0 0 1 8 0v3',
    x: 'M6.5 6.5l11 11M17.5 6.5l-11 11',
    external: 'M14 4h6v6M20 4l-8 8M18 14v2a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-6a4 4 0 0 1 4-4h2'
  };

  root.SMIcons = {
    svg: function (name, size) {
      size = size || 20;
      return '<svg viewBox="0 0 24 24" width="' + size + '" height="' + size + '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="' + P[name] + '"/></svg>';
    }
  };
})(typeof self !== 'undefined' ? self : this);
