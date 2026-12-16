/* Boucherie Nyaa : refonte (maquette). Panier, précommande avec créneau, fiches produit. Aucun envoi réel : démonstration. */
(function () {
  'use strict';
  var P = window.NYAA_PRODUCTS || [];
  var byId = {}; P.forEach(function (p) { byId[p.id] = p; });
  var page = document.body.dataset.page || '';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var fmt = function (n) { return n.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f') + '\u00a0€'; };
  var ARROW = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><path d="M1 8h13M9.5 3.5 14 8l-4.5 4.5"/></svg>';
  var PLUS = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><path d="M8 2v12M2 8h12"/></svg>';
  var CROSS = '<svg viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><path d="m1 1 12 12M13 1 1 13"/></svg>';

  /* ---------- la maison : faits réels (site actuel + fiche Google, relevés le 16/12/2026) */
  var SHOP = {
    tel: '01 39 74 38 80', telHref: 'tel:+33139743880', mail: 'contact@boucherie-nyaa.com',
    maps: 'https://www.google.com/maps/search/?api=1&query=Boucherie+Nyaa+598+route+d%27Andr%C3%A9sy+Carri%C3%A8res-sous-Poissy',
    /* CONFIRM: horaires relevés sur la fiche Google, à valider avec la boucherie */
    hours: { 0: [[480, 780]], 1: [], 2: [[480, 780], [870, 1200]], 3: [[480, 780], [870, 1200]], 4: [[480, 780], [870, 1200]], 5: [[480, 780], [870, 1200]], 6: [[480, 1200]] },
    freeFrom: 120
  };
  var DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  var DAYS3 = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
  var MONTHS3 = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  var MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

  var CATS = [
    { k: 'exception', n: 'Viandes d’exception', raw: ['wagyu', 'angus', 'galice', 'mature', 'argentin'], sub: [['wagyu', 'Wagyu'], ['angus', 'Black Angus'], ['galice', 'Galice'], ['mature', 'Maturé'], ['argentin', 'Argentin']], t: 'Wagyu, Black Angus, Galice, bœuf maturé et bœuf argentin : nos viandes de caractère.' },
    { k: 'fetes', n: 'Fêtes de fin d’année', raw: ['fetes'], t: 'Chapon fermier, dinde fermière, canard, poularde, foie gras : la table de fêtes se précommande dès maintenant.' },
    { k: 'boeuf', n: 'Bœuf', raw: ['boeuf', 'boeufbio'], sub: [['boeuf', 'Tradition'], ['boeufbio', 'Bio']], t: 'Viande d’origine France, découpée en France et emballée à la commande.' },
    { k: 'veau', n: 'Veau', raw: ['veau'], t: 'Rôtis, escalopes et pièces à cuisiner, d’origine France.' },
    { k: 'agneau', n: 'Agneau', raw: ['agneau', 'agneaubio'], sub: [['agneau', 'Tradition'], ['agneaubio', 'Bio']], t: 'Gigot, épaule, côtes et morceaux à mijoter. En Bio : agneau du Périgord.' },
    { k: 'volaille', n: 'Volaille', raw: ['volaille', 'volaillefermiere', 'volaillebio'], sub: [['volaille', 'Tradition'], ['volaillefermiere', 'Fermière'], ['volaillebio', 'Bio']], t: 'Poulet, dinde, volailles fermières et poulet de Bresse.' },
    { k: 'preparation', n: 'Préparations maison', raw: ['preparation'], t: 'Brochettes, kebabs, paupiettes et spécialités préparées par nos bouchers.' },
    { k: 'grillade', n: 'Grillades', raw: ['grillade'], t: 'Brochettes, merguez et saucisses maison.' },
    { k: 'charcuterie', n: 'Charcuterie', raw: ['charcuterie'], t: 'Cecina de León, bresaola Black Angus, pastrami, charcuteries de volaille.' },
    { k: 'traiteur', n: 'Traiteur', raw: ['traiteur'], t: 'Plateaux de charcuterie halal, de fromages et de raclette, de 4 à 30 convives.' }
  ];
  function catOf(p) { for (var i = 0; i < CATS.length; i++) { if (CATS[i].k !== 'fetes' && CATS[i].raw.some(function (r) { return p.c.indexOf(r) > -1; })) return CATS[i]; } return CATS[1]; }
  function isBio(p) { return p.c.some(function (c) { return /bio$/.test(c); }) || / Bio\b/.test(p.n); }
  function origin(p) { var d = (p.d || [])[0] || ''; return d.replace(/^Origine\s*:\s*/, ''); }
  function isPlat(p) { return !!p.pp; }
  function unitPrice(p, pers) { return isPlat(p) ? p.pp[String(pers || 4)] : p.p; }

  /* ---------- panier */
  var store = { get: function (k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }, set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } };
  var cart = store.get('nyaa_cart', []).filter(function (l) { return byId[l.id]; });
  function saveCart() { store.set('nyaa_cart', cart); renderCart(); document.dispatchEvent(new CustomEvent('nyaa:cart')); }
  function keyOf(l) { return l.id + '|' + JSON.stringify(l.o || {}) + '|' + (l.pers || ''); }
  function addLine(l) { var k = keyOf(l), f = cart.filter(function (x) { return keyOf(x) === k; })[0]; if (f) f.q += l.q; else cart.push(l); saveCart(); }
  function lineTotal(l) { return unitPrice(byId[l.id], l.pers) * l.q; }
  function subtotal() { return cart.reduce(function (s, l) { return s + lineTotal(l); }, 0); }
  function count() { return cart.reduce(function (s, l) { return s + l.q; }, 0); }
  function shipFee(sub) { return sub >= 120 ? 0 : sub >= 80 ? 10 : 20; } /* barème Chronofresh du site actuel */
  function lineMeta(l) { var p = byId[l.id], m = []; if (l.pers) m.push(l.pers + ' personnes'); else m.push(p.u); Object.keys(l.o || {}).forEach(function (g) { m.push(l.o[g]); }); return m.join(' · '); }
  function lineHTML(l, i) {
    var p = byId[l.id];
    return '<div class="line"><img src="img/p/' + p.id + '.webp" alt="" loading="lazy"><div><h4>' + esc(p.n) + '</h4><small>' + esc(lineMeta(l)) + '</small>' +
      '<div class="qty"><button data-q="' + i + '" data-d="-1" aria-label="Retirer une unité">−</button><span>' + l.q + '</span><button data-q="' + i + '" data-d="1" aria-label="Ajouter une unité">+</button></div></div>' +
      '<div><div class="pr">' + fmt(lineTotal(l)) + '</div><button class="rm" data-rm="' + i + '">Retirer</button></div></div>';
  }
  function renderCart() {
    var n = count(), b = $('#cartN'); if (b) { b.textContent = n; b.hidden = !n; }
    var body = $('#drB'), foot = $('#drF'); if (!body) return;
    if (!cart.length) { body.innerHTML = '<div class="empty"><b>Votre panier est vide</b>Choisissez vos pièces, puis précommandez pour le créneau de retrait ou de livraison de votre choix.</div>'; foot.hidden = true; return; }
    foot.hidden = false; body.innerHTML = cart.map(lineHTML).join('');
    var s = subtotal(), left = SHOP.freeFrom - s;
    $('#drSub').textContent = fmt(s);
    $('#drProg').style.setProperty('--w', Math.min(100, s / SHOP.freeFrom * 100) + '%');
    $('#drProgT').innerHTML = left > 0 ? 'Plus que <b>' + fmt(left) + '</b> pour la livraison offerte. Retrait Drive toujours gratuit.' : 'Livraison offerte partout en France. Retrait Drive gratuit.';
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-q],[data-rm]'); if (!t) return;
    if (t.dataset.rm != null) cart.splice(+t.dataset.rm, 1);
    else { var l = cart[+t.dataset.q]; l.q += +t.dataset.d; if (l.q < 1) cart.splice(+t.dataset.q, 1); }
    saveCart();
  });

  /* ---------- temps (heure de Paris) et créneaux */
  function parisNow() {
    var parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date());
    var g = function (t) { return parts.filter(function (p) { return p.type === t; })[0].value; };
    return { date: g('year') + '-' + g('month') + '-' + g('day'), min: (+g('hour')) * 60 + (+g('minute')) };
  }
  function addDays(ds, n) { var d = new Date(ds + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function dow(ds) { return new Date(ds + 'T12:00:00Z').getUTCDay(); }
  function dLabel(ds) { var d = new Date(ds + 'T12:00:00Z'); return DAYS[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()]; }
  function toMin(t) { return (+t.slice(0, 2)) * 60 + (+t.slice(3)); }
  var AM = ['10:00', '10:30', '11:00', '11:30', '12:00', '12:30'], PM = ['16:00', '16:30', '17:00', '17:30', '18:00', '18:30'];
  /* Règles du Drive (site actuel) : commande 8h-11h => retrait 10h-13h ; 11h01-17h => 16h-19h ; après 17h => lendemain dès 10h ; préparation environ 2h.
     CONFIRM: découpage en créneaux de 30 minutes proposé pour la maquette. Lundi fermé, dimanche matin uniquement. */
  function driveSlots(ds) {
    var w = dow(ds); if (w === 1 || /-(12-25|01-01)$/.test(ds)) return []; /* CONFIRM: fermeture le 25 décembre et le 1er janvier */
    var now = parisNow(), list = (w === 0 ? AM : AM.concat(PM)).map(function (t) { return { t: t, ok: true, pm: toMin(t) >= 900 }; });
    if (ds < now.date) return [];
    if (ds === now.date) {
      list.forEach(function (s) {
        var m = toMin(s.t);
        if (now.min > 17 * 60) s.ok = false;
        else if (now.min > 11 * 60) s.ok = s.pm && m >= now.min + 120;
        else s.ok = m >= now.min + 120;
      });
    }
    return list;
  }
  function dayList(mode) {
    var now = parisNow(), out = [];
    for (var i = 0; i < 14; i++) {
      var ds = addDays(now.date, i), w = dow(ds), ok;
      if (mode === 'livraison') ok = i >= 2 && w !== 0 && w !== 1 && !/-(12-25|01-01)$/.test(ds); /* CONFIRM: jours de livraison Chronofresh */
      else ok = driveSlots(ds).some(function (s) { return s.ok; });
      out.push({ ds: ds, ok: ok });
    }
    return out;
  }
  function isOpen() { var n = parisNow(); return (SHOP.hours[dow(n.date)] || []).some(function (r) { return n.min >= r[0] && n.min < r[1]; }); }
  function hm(m) { return Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + ('0' + m % 60).slice(-2) : ''); }
  var booking = store.get('nyaa_booking', null);
  function bookingLabel(b) { if (!b || !b.date) return ''; return b.mode === 'livraison' ? 'Livraison le ' + dLabel(b.date) : 'Retrait Drive ' + dLabel(b.date) + (b.slot ? ' à ' + b.slot.replace(':', ' h ') : ''); }

  /* ---------- gabarit commun */
  var NAV = [['boutique.html', 'La Boutique', 'boutique'], ['boutique.html#exception', 'Viandes d’exception', 'x'], ['boutique.html#traiteur', 'Traiteur', 'x'], ['maison.html', 'La Maison', 'maison'], ['contact.html', 'Contact', 'contact']];
  var navHTML = NAV.map(function (n) { return '<a href="' + n[0] + '"' + (n[2] === page ? ' class="on" aria-current="page"' : '') + '>' + n[1] + '</a>'; }).join('');
  document.body.insertAdjacentHTML('afterbegin',
    '<a class="sr" href="#main">Aller au contenu</a>' +
    '<div class="demo-bar">Maquette de refonte réalisée par <b>Gabriel Fortun</b>. Ce n’est pas le site officiel de Boucherie Nyaa, aucune commande n’est transmise.</div>' +
    '<header class="hdr" id="hdr"><div class="wrap hdr-in"><a class="logo" href="index.html" aria-label="Boucherie Nyaa, accueil"><img src="img/logo.png" alt="Boucherie Nyaa" width="1305" height="247"></a>' +
    '<nav class="nav" aria-label="Navigation principale">' + navHTML + '</nav>' +
    '<div class="hdr-act"><a class="hdr-tel" href="' + SHOP.telHref + '">' + SHOP.tel + '</a><a class="btn btn-sm" href="precommande.html">Précommander</a>' +
    '<button class="cart-btn" id="cartBtn" aria-label="Ouvrir le panier"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true"><path d="M3.5 6.5h13l-1 11h-11z"/><path d="M7 6.5V5a3 3 0 0 1 6 0v1.5"/></svg><span class="cart-n" id="cartN" hidden>0</span></button>' +
    '<button class="burger" id="burger" aria-label="Menu" aria-expanded="false"><i><span></span><span></span></i></button></div></div></header>' +
    '<nav class="mnav" id="mnav" aria-label="Menu mobile">' + navHTML + '<a class="btn" href="precommande.html">Précommander</a><small>' + SHOP.tel + '<br>598 route d’Andrésy, 78955 Carrières-sous-Poissy</small></nav>');
  document.body.insertAdjacentHTML('beforeend',
    '<footer class="ftr"><div class="wrap"><div class="ftr-g"><div><img class="lg" src="img/logo.png" alt="Boucherie Nyaa" width="1305" height="247" loading="lazy"><p>Boucherie halal et bio, viandes d’exception. Retrait Drive à Carrières-sous-Poissy et livraison partout en France en 48 h.</p>' +
    '<div class="soc"><a href="https://www.instagram.com/boucherienyaa/" target="_blank" rel="noopener" aria-label="Instagram"><svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.2"><rect x="2" y="2" width="14" height="14" rx="4"/><circle cx="9" cy="9" r="3.2"/><circle cx="13" cy="5" r=".6" fill="currentColor"/></svg></a>' +
    '<a href="https://www.facebook.com/BoucherieNyaa/" target="_blank" rel="noopener" aria-label="Facebook"><svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M10.5 16V9.5h2l.4-2.5h-2.4V5.6c0-.8.3-1.3 1.4-1.3H13V2.1C12.700 2 12 2 11.3 2 9.500 2 8.300 3.100 8.300 5.200V7H6v2.500h2.300V16"/></svg></a>' +
    '<a href="https://www.youtube.com/channel/UC7celUznzeT_tRM_O1xB0Pw" target="_blank" rel="noopener" aria-label="YouTube"><svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.2"><rect x="1.500" y="4" width="15" height="10" rx="3"/><path d="m7.500 6.800 3.800 2.200-3.800 2.200z"/></svg></a></div></div>' +
    '<div><h4>La Boutique</h4><ul>' + CATS.slice(0, 6).map(function (c) { return '<li><a href="boutique.html#' + c.k + '">' + c.n + '</a></li>'; }).join('') + '<li><a href="boutique.html#traiteur">Traiteur</a></li></ul></div>' +
    '<div><h4>Services</h4><ul><li><a href="precommande.html">Précommander</a></li><li><a href="index.html#service">Retrait Drive</a></li><li><a href="index.html#service">Livraison en 48 h</a></li><li><a href="precommande.html#sur-mesure">Commande sur mesure</a></li><li><a href="maison.html#pro">Professionnels</a></li></ul></div>' +
    '<div><h4>Nous trouver</h4><ul><li>598 route d’Andrésy<br>78955 Carrières-sous-Poissy</li><li><a href="' + SHOP.telHref + '">' + SHOP.tel + '</a></li><li><a href="mailto:' + SHOP.mail + '">' + SHOP.mail + '</a></li><li><a href="https://www.boucherie-nyaa.com/2020/content/3-cgv" target="_blank" rel="noopener">C.G.V</a> · <a href="https://www.boucherie-nyaa.com/2020/content/2-mentions-legales" target="_blank" rel="noopener">Mentions légales</a></li></ul></div></div>' +
    '<div class="ftr-b"><span>© 2026 Boucherie Nyaa · SIRET 451 842 751 00013 · Paiement sécurisé 3D Secure</span><span>Maquette de refonte : Gabriel Fortun</span></div></div></footer>' +
    '<div class="mbar"><a href="' + SHOP.telHref + '">Appeler</a><a href="precommande.html">Précommander</a></div>' +
    '<div class="scrim" id="scrim"></div>' +
    '<aside class="drawer" id="drawer" aria-label="Panier" aria-hidden="true"><div class="dr-h"><h2>Votre panier</h2><button class="x" data-close aria-label="Fermer le panier">' + CROSS + '</button></div><div class="dr-b" id="drB"></div>' +
    '<div class="dr-f" id="drF"><div class="tot big"><span>Sous-total</span><b id="drSub"></b></div><div class="prog" id="drProg"></div><p class="prog-t" id="drProgT"></p><a class="btn btn-block" href="precommande.html">Précommander ' + ARROW + '</a></div></aside>' +
    '<div class="modal" id="modal" role="dialog" aria-modal="true" aria-label="Fiche produit"><div class="modal-c" id="modalC"></div></div>' +
    '<div class="toast" id="toast" role="status"></div>');

  var hdr = $('#hdr'), scrim = $('#scrim'), drawer = $('#drawer'), modal = $('#modal');
  function onScroll() { hdr.classList.toggle('solid', window.scrollY > 30); }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  $('#burger').addEventListener('click', function () { var o = document.body.classList.toggle('menu-open'); this.setAttribute('aria-expanded', o); });
  $$('#mnav a').forEach(function (a) { a.addEventListener('click', function () { document.body.classList.remove('menu-open'); }); });
  function openDrawer() { closeModal(); drawer.classList.add('on'); scrim.classList.add('on'); drawer.setAttribute('aria-hidden', 'false'); }
  function closeAll() { drawer.classList.remove('on'); scrim.classList.remove('on'); drawer.setAttribute('aria-hidden', 'true'); closeModal(); }
  function closeModal() { modal.classList.remove('on'); if (!drawer.classList.contains('on')) scrim.classList.remove('on'); }
  $('#cartBtn').addEventListener('click', openDrawer);
  scrim.addEventListener('click', closeAll);
  modal.addEventListener('click', function (e) { if (e.target === modal) closeAll(); });
  document.addEventListener('click', function (e) { if (e.target.closest('[data-close]')) closeAll(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeAll(); });
  var toastT;
  function toast(msg, action) {
    var t = $('#toast'); t.innerHTML = '<span>' + msg + '</span>' + (action ? '<button id="toastA">' + action + '</button>' : ''); t.classList.add('on');
    if (action) $('#toastA').addEventListener('click', function () { t.classList.remove('on'); openDrawer(); });
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('on'); }, 3600);
  }

  /* ---------- cartes et fiche produit */
  function badges(p) { var b = ''; if (isBio(p)) b += '<span class="badge bio">Bio</span>'; if (/maison/i.test(p.n) || (p.d || []).some(function (d) { return /Fait maison/i.test(d); })) b += '<span class="badge">Fait maison</span>'; return b ? '<div class="badges">' + b + '</div>' : ''; }
  function card(p) {
    if (isPlat(p)) {
      return '<article class="card menu"><div class="top"><img src="img/p/' + p.id + '.webp" alt="" loading="lazy" width="360" height="360"><div><span class="card-tag">Traiteur</span><h3><button data-open="' + p.id + '">' + esc(p.n) + '</button></h3></div></div>' +
        '<ul>' + p.comp.map(function (c) { return /:$/.test(c) ? '<li class="h">' + esc(c.replace(/\s*:$/, '')) + '</li>' : '<li>' + esc(c) + '</li>'; }).join('') + '</ul>' +
        '<div class="card-f"><div class="price">' + fmt(p.p) + '<small>pour 4 personnes, jusqu’à 30</small></div><button class="add" data-open="' + p.id + '" aria-label="Choisir ' + esc(p.n) + '">' + PLUS + '</button></div></article>';
    }
    return '<article class="card">' + badges(p) + '<span class="card-img"><img src="img/p/' + p.id + '.webp" alt="" loading="lazy" width="720" height="480"></span>' +
      '<div class="card-b"><span class="card-tag">' + catOf(p).n + '</span><h3><button data-open="' + p.id + '">' + esc(p.n) + '</button></h3><p class="card-o">' + esc(origin(p)) + '</p>' +
      '<div class="card-f"><div class="price">' + fmt(p.p) + '<small>' + esc(p.u) + '</small></div><button class="add" data-add="' + p.id + '" aria-label="Ajouter ' + esc(p.n) + ' au panier">' + PLUS + '</button></div></div></article>';
  }
  function openProduct(id) {
    var p = byId[id]; if (!p) return; var q = 1, pers = 4;
    var opts = (p.o || []).map(function (g, gi) {
      return '<div class="opt"><span class="opt-l">' + esc(g.g) + '</span><div class="pills">' + g.v.map(function (v, i) { return '<label><input type="radio" name="o' + gi + '" value="' + esc(v) + '"' + (i ? '' : ' checked') + '><span>' + esc(v) + '</span></label>'; }).join('') + '</div></div>';
    }).join('');
    if (isPlat(p)) { var o = ''; for (var i = 4; i <= 30; i++) o += '<option value="' + i + '">' + i + ' personnes</option>'; opts += '<div class="opt"><label class="opt-l" for="mPers">Nombre de convives</label><select class="fld" id="mPers" style="width:100%">' + o + '</select></div>'; }
    var det = isPlat(p) ? p.comp.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') : (p.d || []).map(function (d) { return '<li>' + esc(d) + '</li>'; }).join('');
    $('#modalC').innerHTML = '<button class="x" data-close aria-label="Fermer">' + CROSS + '</button><div class="modal-img"><img src="img/p/' + p.id + '.webp" alt="' + esc(p.n) + '"></div>' +
      '<div class="modal-b"><span class="card-tag">' + catOf(p).n + '</span><h2>' + esc(p.n) + '</h2><div class="price"><span id="mPrice">' + fmt(p.p) + '</span><small id="mUnit">' + esc(isPlat(p) ? 'le plateau pour 4 personnes' : p.u) + '</small></div>' + opts +
      (det ? '<ul class="det">' + det + '</ul>' : '') +
      '<div class="buy"><div class="qty"><button id="mMinus" aria-label="Moins">−</button><span id="mQ">1</span><button id="mPlus" aria-label="Plus">+</button></div><button class="btn" id="mAdd">Ajouter au panier</button></div></div>';
    function upd() { $('#mQ').textContent = q; $('#mPrice').textContent = fmt(unitPrice(p, pers) * q); if (isPlat(p)) $('#mUnit').textContent = 'le plateau pour ' + pers + ' personnes'; }
    $('#mMinus').onclick = function () { q = Math.max(1, q - 1); upd(); }; $('#mPlus').onclick = function () { q++; upd(); };
    if (isPlat(p)) $('#mPers').onchange = function () { pers = +this.value; upd(); };
    $('#mAdd').onclick = function () {
      var o = {}; (p.o || []).forEach(function (g, gi) { o[g.g] = $('input[name=o' + gi + ']:checked', modal).value; });
      var l = { id: p.id, q: q, o: o }; if (isPlat(p)) l.pers = pers; addLine(l); closeModal(); toast(esc(p.n) + ' ajouté au panier', 'Voir le panier');
    };
    modal.classList.add('on'); scrim.classList.add('on'); $('#modalC').scrollTop = 0; $('.x', modal).focus();
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-add]'), o = e.target.closest('[data-open]');
    if (a) { var p = byId[a.dataset.add]; if (p.o) openProduct(p.id); else { addLine({ id: p.id, q: 1, o: {} }); toast(esc(p.n) + ' ajouté au panier', 'Voir le panier'); } }
    else if (o) openProduct(o.dataset.open);
  });

  /* ---------- horaires */
  $$('[data-hours]').forEach(function (tb) {
    var today = dow(parisNow().date);
    tb.innerHTML = [2, 3, 4, 5, 6, 0, 1].map(function (d) {
      var r = SHOP.hours[d], txt = r.length ? r.map(function (x) { return hm(x[0]) + ' à ' + hm(x[1]); }).join(' · ') : 'Fermé';
      return '<tr' + (d === today ? ' class="today"' : '') + '><td>' + DAYS[d].charAt(0).toUpperCase() + DAYS[d].slice(1) + '</td><td>' + txt + '</td></tr>';
    }).join('');
  });
  $$('[data-open-badge]').forEach(function (b) { var o = isOpen(); b.textContent = o ? 'Ouvert actuellement' : 'Fermé actuellement'; b.classList.toggle('closed', !o); });

  /* ---------- formulaires de démonstration */
  $$('form[data-demo]').forEach(function (f) {
    f.addEventListener('submit', function (e) {
      e.preventDefault(); var ok = f.nextElementSibling; f.hidden = true; if (ok) { ok.hidden = false; ok.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    });
  });

  /* ---------- apparitions au défilement */
  var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }); }, { threshold: .12, rootMargin: '0px 0px -40px' }) : null;
  $$('.reveal,.bars').forEach(function (el) { if (io) io.observe(el); else el.classList.add('in'); });

  /* ================= ACCUEIL ================= */
  if (page === 'home') {
    var rail = $('#selection');
    if (rail) rail.innerHTML = ['543', '715', '716', '607', '718', '724', '545', '725'].map(function (id) { return byId[id] ? card(byId[id]) : ''; }).join('');
    $$('[data-from]').forEach(function (el) { var m = Math.min.apply(null, P.filter(function (p) { return p.c.indexOf(el.dataset.from) > -1; }).map(function (p) { return p.p; })); el.textContent = 'dès ' + fmt(m); });
    var fr = $('#fetesRail'); if (fr) fr.innerHTML = ['699', '702', '703', '688', '708', '706'].map(function (id) { return byId[id] ? card(byId[id]) : ''; }).join('');
    // barre de précommande
    var mode = 'drive', selD = $('#bkDate'), selS = $('#bkSlot'), slotWrap = $('#bkSlotWrap');
    var fillSlots = function () {
      if (mode === 'livraison') { slotWrap.querySelector('.book-lbl').textContent = 'Transport'; selS.innerHTML = '<option>Colis réfrigéré Chronofresh</option>'; selS.disabled = true; return; }
      slotWrap.querySelector('.book-lbl').textContent = 'Créneau'; selS.disabled = false;
      selS.innerHTML = driveSlots(selD.value).filter(function (s) { return s.ok; }).map(function (s) { return '<option value="' + s.t + '">' + s.t.replace(':', ' h ') + '</option>'; }).join('');
    };
    var fillDates = function () {
      selD.innerHTML = dayList(mode).filter(function (d) { return d.ok; }).slice(0, 10).map(function (d) { var l = dLabel(d.ds); return '<option value="' + d.ds + '">' + l.charAt(0).toUpperCase() + l.slice(1) + '</option>'; }).join(''); fillSlots();
    };
    $$('#bkMode button').forEach(function (b) { b.addEventListener('click', function () { mode = b.dataset.mode; $$('#bkMode button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); fillDates(); }); });
    selD.addEventListener('change', fillSlots); fillDates();
    $('#bkGo').addEventListener('click', function () {
      store.set('nyaa_booking', { mode: mode, date: selD.value, slot: mode === 'drive' ? selS.value : null });
      location.href = count() ? 'precommande.html?etape=2' : 'boutique.html?creneau=1';
    });
  }

  /* ================= BOUTIQUE ================= */
  if (page === 'boutique') {
    var cur = 'exception', sub = '', q = '', sort = 'd';
    var list = $('#cats'), grid = $('#grid'), subs = $('#subs');
    var inCat = function (p, c) { return c.raw.some(function (r) { return p.c.indexOf(r) > -1; }); };
    list.innerHTML = '<li><button data-cat="all" aria-pressed="false">Toute la boutique <small>' + P.length + '</small></button></li>' + CATS.map(function (c) { return '<li><button data-cat="' + c.k + '" aria-pressed="false">' + c.n + ' <small>' + P.filter(function (p) { return inCat(p, c); }).length + '</small></button></li>'; }).join('');
    var render = function () {
      var c = CATS.filter(function (x) { return x.k === cur; })[0], items = P.slice();
      if (q) { var nq = q.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe'); items = items.filter(function (p) { return p.n.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').indexOf(nq) > -1; }); }
      else if (c) { items = items.filter(function (p) { return inCat(p, c); }); if (sub) items = items.filter(function (p) { return p.c.indexOf(sub) > -1; }); }
      if (sort === 'a') items.sort(function (a, b) { return a.p - b.p; }); if (sort === 'z') items.sort(function (a, b) { return b.p - a.p; }); if (sort === 'n') items.sort(function (a, b) { return a.n.localeCompare(b.n, 'fr'); });
      $$('#cats button').forEach(function (b) { b.setAttribute('aria-pressed', !q && b.dataset.cat === cur); });
      $('#catName').innerHTML = (q ? 'Recherche' : c ? c.n : 'Toute la boutique') + '<small>' + items.length + ' produit' + (items.length > 1 ? 's' : '') + '</small>';
      $('#catIntro').textContent = q ? 'Résultats pour « ' + q + ' »' : c ? c.t : 'Bœuf, veau, agneau, volaille, charcuterie, traiteur et viandes d’exception.';
      subs.innerHTML = (!q && c && c.sub) ? '<button data-sub="" aria-pressed="' + (!sub) + '">Tout</button>' + c.sub.map(function (s) { return '<button data-sub="' + s[0] + '" aria-pressed="' + (sub === s[0]) + '">' + s[1] + '</button>'; }).join('') : '';
      subs.hidden = !subs.innerHTML;
      grid.innerHTML = items.length ? items.map(card).join('') : '<p class="none">Aucun produit ne correspond. Essayez un autre mot, ou appelez la boucherie au ' + SHOP.tel + '.</p>';
    };
    var fromHash = function () { var h = location.hash.slice(1); if (h === 'all' || CATS.some(function (c) { return c.k === h; })) { cur = h; sub = ''; q = ''; $('#search').value = ''; } render(); };
    list.addEventListener('click', function (e) { var b = e.target.closest('[data-cat]'); if (!b) return; history.replaceState(null, '', '#' + b.dataset.cat); fromHash(); window.scrollTo({ top: $('#shopTop').getBoundingClientRect().top + window.scrollY - 90, behavior: 'smooth' }); });
    subs.addEventListener('click', function (e) { var b = e.target.closest('[data-sub]'); if (!b) return; sub = b.dataset.sub; render(); });
    $('#search').addEventListener('input', function () { q = this.value.trim(); render(); });
    $('#sort').addEventListener('change', function () { sort = this.value; render(); });
    window.addEventListener('hashchange', fromHash); fromHash();
    if (/creneau=1/.test(location.search) && booking) setTimeout(function () { toast('Créneau retenu : ' + bookingLabel(booking) + '. Composez votre panier.'); }, 500);
  }

  /* ================= PRÉCOMMANDE ================= */
  if (page === 'precommande') {
    var st = { step: 1, mode: (booking && booking.mode) || 'drive', date: (booking && booking.date) || '', slot: (booking && booking.slot) || '' };
    var panes = $$('.pane'), stepEls = $$('#stepper li');
    var fee = function () { return st.mode === 'livraison' ? shipFee(subtotal()) : 0; };
    var valid = function () { var dl = dayList(st.mode).filter(function (d) { return d.ds === st.date && d.ok; })[0]; if (!dl) { st.date = ''; st.slot = ''; return; } if (st.mode === 'drive' && !driveSlots(st.date).some(function (s) { return s.ok && s.t === st.slot; })) st.slot = ''; };
    var recap = function () {
      $('#rcB').innerHTML = cart.length ? cart.map(lineHTML).join('') : '<div class="empty" style="padding:30px 0">Panier vide</div>';
      var s = subtotal(); $('#rcSub').textContent = fmt(s);
      $('#rcShipL').textContent = st.mode === 'livraison' ? 'Livraison Chronofresh' : 'Retrait Drive';
      $('#rcShip').textContent = cart.length ? (fee() ? fmt(fee()) : 'Offert') : '·';
      $('#rcTot').textContent = fmt(s + (cart.length ? fee() : 0));
      $('#rcSlot').innerHTML = st.date ? 'Votre créneau<b>' + bookingLabel(st) + '</b>' : 'Créneau à choisir à l’étape 2';
      $('#feeL').textContent = cart.length ? (shipFee(s) ? fmt(shipFee(s)) : 'Offerte') : 'dès 120 € offerte';
      $('#n1').disabled = !cart.length; $('#n2').disabled = !(st.date && (st.mode === 'livraison' || st.slot));
      $('#p1Empty').hidden = !!cart.length; $('#p1Lines').innerHTML = cart.map(lineHTML).join('');
    };
    var drawSlots = function () {
      valid();
      $$('#modes .mode').forEach(function (m) { m.setAttribute('aria-pressed', m.dataset.mode === st.mode); });
      $('#days').innerHTML = dayList(st.mode).map(function (d) { var x = new Date(d.ds + 'T12:00:00Z'); return '<button class="day" data-day="' + d.ds + '"' + (d.ok ? '' : ' disabled') + ' aria-pressed="' + (d.ds === st.date) + '"><small>' + DAYS3[x.getUTCDay()] + '</small><b>' + x.getUTCDate() + '</b><small>' + MONTHS3[x.getUTCMonth()] + '</small></button>'; }).join('');
      var box = $('#slots');
      if (st.mode === 'livraison') box.innerHTML = '<p class="note">' + (st.date ? 'Livraison souhaitée le <b>' + dLabel(st.date) + '</b>. ' : 'Choisissez votre jour de livraison. ') + 'Votre commande est préparée par nos bouchers, placée en colis réfrigéré maintenu entre 0 et 4 °C pendant 48 h, puis expédiée par Chronofresh.</p>';
      else if (!st.date) box.innerHTML = '<p class="note">Choisissez un jour pour afficher les créneaux de retrait.</p>';
      else {
        var sl = driveSlots(st.date), grp = function (pm, lbl) { var g = sl.filter(function (s) { return s.pm === pm; }); return g.length ? '<p class="slot-g">' + lbl + '</p><div class="slots">' + g.map(function (s) { return '<button class="slot" data-slot="' + s.t + '"' + (s.ok ? '' : ' disabled') + ' aria-pressed="' + (s.t === st.slot) + '">' + s.t.replace(':', ' h ') + '</button>'; }).join('') + '</div>' : ''; };
        box.innerHTML = grp(false, 'Matin, de 10 h à 13 h') + grp(true, 'Après-midi, de 16 h à 19 h') + '<p class="note">Vos produits sont préparés spécialement le jour du retrait. Comptez environ 2 h de préparation.</p>';
      }
      $('#shipFields').hidden = st.mode !== 'livraison';
      $$('#shipFields input').forEach(function (i) { i.required = st.mode === 'livraison'; });
      store.set('nyaa_booking', { mode: st.mode, date: st.date, slot: st.slot }); recap();
    };
    var go = function (n) {
      st.step = n; panes.forEach(function (p, i) { p.classList.toggle('on', i === n - 1); });
      stepEls.forEach(function (s, i) { s.classList.toggle('on', i === n - 1); s.classList.toggle('done', i < n - 1); });
      window.scrollTo({ top: $('#flowTop').getBoundingClientRect().top + window.scrollY - 100, behavior: 'smooth' });
    };
    $('#modes').addEventListener('click', function (e) { var m = e.target.closest('.mode'); if (!m) return; st.mode = m.dataset.mode; st.slot = ''; drawSlots(); });
    $('#days').addEventListener('click', function (e) { var d = e.target.closest('.day'); if (!d || d.disabled) return; st.date = d.dataset.day; st.slot = ''; drawSlots(); });
    $('#slots').addEventListener('click', function (e) { var s = e.target.closest('.slot'); if (!s || s.disabled) return; st.slot = s.dataset.slot; drawSlots(); });
    $$('[data-go]').forEach(function (b) { b.addEventListener('click', function () { go(+b.dataset.go); }); });
    document.addEventListener('nyaa:cart', function () { if (st.step < 4) { recap(); if (!cart.length && st.step > 1) go(1); } });
    $('#coords').addEventListener('submit', function (e) {
      e.preventDefault(); var f = new FormData(this), s = subtotal(), ref = 'NY-' + Math.random().toString(36).slice(2, 8).toUpperCase();
      $('#ref').textContent = ref;
      $('#doneDl').innerHTML = '<dt>Nom</dt><dd>' + esc(f.get('prenom') + ' ' + f.get('nom')) + '</dd><dt>' + (st.mode === 'livraison' ? 'Livraison' : 'Retrait') + '</dt><dd>' + bookingLabel(st) + (st.mode === 'livraison' ? '<br>' + esc(f.get('adresse') + ', ' + f.get('cp') + ' ' + f.get('ville')) : '<br>598 route d’Andrésy, 78955 Carrières-sous-Poissy') + '</dd>' +
        '<dt>Commande</dt><dd>' + cart.map(function (l) { return l.q + ' × ' + esc(byId[l.id].n) + ' <span class="muted">(' + esc(lineMeta(l)) + ')</span>'; }).join('<br>') + '</dd><dt>Total</dt><dd>' + fmt(s + fee()) + (st.mode === 'livraison' ? ' dont livraison ' + (fee() ? fmt(fee()) : 'offerte') : '') + '</dd>';
      var ics = $('#ics'); ics.hidden = st.mode !== 'drive';
      if (st.mode === 'drive') {
        var d = st.date.replace(/-/g, ''), t = st.slot.replace(':', ''), end = ('0' + Math.floor((toMin(st.slot) + 30) / 60)).slice(-2) + ('0' + (toMin(st.slot) + 30) % 60).slice(-2);
        var txt = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Boucherie Nyaa//Maquette//FR', 'BEGIN:VEVENT', 'UID:' + ref + '@boucherie-nyaa', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]|\.\d+/g, ''), 'DTSTART;TZID=Europe/Paris:' + d + 'T' + t + '00', 'DTEND;TZID=Europe/Paris:' + d + 'T' + end + '00', 'SUMMARY:Retrait Drive Boucherie Nyaa (' + ref + ')', 'LOCATION:598 route d\'Andrésy\\, 78955 Carrières-sous-Poissy', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
        ics.href = URL.createObjectURL(new Blob([txt], { type: 'text/calendar' })); ics.download = 'retrait-boucherie-nyaa.ics';
      }
      cart = []; store.set('nyaa_cart', cart); store.set('nyaa_booking', null); renderCart(); $('#recap').hidden = true; $('#flow').style.gridTemplateColumns = '1fr'; go(4);
    });
    // onglets
    var tabs = $$('#tabs button'), setTab = function (k) { tabs.forEach(function (t) { t.setAttribute('aria-selected', t.dataset.tab === k); }); $('#tabOrder').hidden = k !== 'order'; $('#tabCustom').hidden = k !== 'custom'; };
    tabs.forEach(function (t) { t.addEventListener('click', function () { setTab(t.dataset.tab); }); });
    if (location.hash === '#sur-mesure') setTab('custom');
    var dmin = $('#cDate'); if (dmin) dmin.min = addDays(parisNow().date, 1);
    drawSlots();
    if (/etape=2/.test(location.search) && cart.length) go(2);
  }

  renderCart();
})();
