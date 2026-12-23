// Solo per aprire le schermate nel browser. NON va portato nell'app.
class DCLogic {
  constructor(p) { this.props = p || {}; }
  setState(n) { this.state = Object.assign({}, this.state, n); if (!this._q) { this._q = true; queueMicrotask(() => { this._q = false; this._draw(); }); } }
}
function avvia(Component) {
  const tpl = document.getElementById('modello').content, root = document.getElementById('app'), c = new Component({});
  const get = (k, s) => k.trim().split('.').reduce((o, p) => (o == null ? o : o[p]), s);
  const one = /^\{\{([^}]+)\}\}$/, NS = 'http://www.w3.org/2000/svg';
  const sub = (t, s) => t.replace(/\{\{([^}]+)\}\}/g, (_, k) => { const v = get(k, s); return v == null ? '' : v; });
  const build = (n, s, out) => { for (const k of n.childNodes) {
    if (k.nodeType === 3) { out.push(sub(k.data, s)); continue; } if (k.nodeType !== 1) continue;
    const t = k.tagName.toLowerCase();
    if (t === 'sc-if') { if (get(k.getAttribute('value').match(one)[1], s)) build(k, s, out); continue; }
    if (t === 'sc-for') { for (const x of get(k.getAttribute('list').match(one)[1], s) || []) build(k, Object.assign({}, s, { [k.getAttribute('as')]: x }), out); continue; }
    const v = { t: k.namespaceURI === NS ? k.tagName : t, ns: k.namespaceURI, a: {}, on: {}, ch: [] };
    for (const a of k.attributes) { const m = a.value.match(one), x = m ? get(m[1], s) : sub(a.value, s);
      if (/^on/.test(a.name)) v.on[a.name] = x; else if (a.name === 'ref') v.ref = x; else if (a.name === 'disabled') { if (x === true) v.a.disabled = ''; } else v.a[a.name] = String(x == null ? '' : x); }
    build(k, s, v.ch); out.push(v);
  } return out; };
  const EV = { onclick: 'click', onchange: 'input', onkeydown: 'keydown', onpointermove: 'pointermove', onpointerdown: 'pointerdown' };
  const make = (v) => { if (typeof v === 'string') return document.createTextNode(v); const e = document.createElementNS(v.ns, v.t); e._h = {}; for (const k in EV) if (v.on[k]) e.addEventListener(EV[k], (x) => e._h[k] && e._h[k](x)); return patch(e, v); };
  const patch = (e, v) => { e._h = v.on; for (const a of [...e.attributes]) if (!(a.name in v.a) && e.tagName !== 'CANVAS') e.removeAttribute(a.name);
    for (const k in v.a) if (e.getAttribute(k) !== v.a[k]) e.setAttribute(k, v.a[k]);
    kids(e, v.ch); if ('value' in v.a && e.tagName === 'INPUT' && e.value !== v.a.value) e.value = v.a.value; if (v.ref && !e._r) { e._r = true; setTimeout(() => v.ref(e)); } return e; };
  const kids = (e, ch) => { ch.forEach((v, i) => { const o = e.childNodes[i]; if (!o) e.appendChild(make(v)); else if (typeof v === 'string') { if (o.nodeType === 3) { if (o.data !== v) o.data = v; } else e.replaceChild(make(v), o); }
    else if (o.nodeType === 1 && o.tagName.toLowerCase() === v.t.toLowerCase() && Object.keys(EV).every((k) => !v.on[k] === !(o._h || {})[k])) patch(o, v); else e.replaceChild(make(v), o); }); while (e.childNodes.length > ch.length) e.lastChild.remove(); };
  c._draw = () => kids(root, build(tpl, c.renderVals(), [])); window.schermata = c; c._draw();
}
