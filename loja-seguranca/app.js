(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const porId = Object.fromEntries(PRODUTOS.map(p => [p.id, p]));

  /* ---------- links ---------- */
  function linkCompra(p) {
    if (p.amazon && CONFIG.amazonTag) return p.link + "&tag=" + encodeURIComponent(CONFIG.amazonTag);
    return p.link;
  }
  function textoBotao(p) { return p.amazon ? "Na Amazon" : "Ver preço"; }

  /* ---------- ícones por categoria ---------- */
  const ICONES = {
    vpn: '<path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6l-8-3Z"/><path d="M8.5 12h7M12 8.5v7"/>',
    antivirus: '<circle cx="12" cy="12" r="4"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
    senhas: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M16 7l3 3M14 9l2 2"/>',
    backup: '<path d="M7 18a4 4 0 0 1-.6-8 6 6 0 0 1 11.5 1.5A3.5 3.5 0 0 1 17.5 18Z"/><path d="M12 11v6M9.5 13.5 12 11l2.5 2.5"/>',
    familia: '<circle cx="8" cy="7" r="2.5"/><circle cx="16.5" cy="9" r="2"/><path d="M3.5 20v-3a4.5 4.5 0 0 1 9 0v3M13 20v-2.5a3.5 3.5 0 0 1 7 0V20"/>',
    casa: '<path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.5V20h13V9.5"/><rect x="10" y="13" width="4" height="7"/>',
  };
  const icone = (cat, t = 30) =>
    `<svg class="card-icone" width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONES[cat]}</svg>`;

  /* ---------- catálogo ---------- */
  const estado = { cat: "todos", busca: "", gratis: false };
  const grade = $("#grade");
  const normal = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

  function cardHTML(p) {
    const c = CATEGORIAS[p.cat];
    return `
    <article class="card" data-id="${p.id}">
      <div class="card-capa" style="background:${c.cor}">
        ${icone(p.cat)}
        <span class="card-sigla" aria-hidden="true">${p.sigla}</span>
        ${p.destaque ? `<span class="selo">${p.destaque}</span>` : ""}
        ${p.gratis ? `<span class="selo-gratis">tem grátis</span>` : ""}
        <span class="card-cat">${c.curto}${p.amazon ? " · Amazon" : ""}</span>
      </div>
      <div class="card-corpo">
        <h3>${p.nome}</h3>
        <p>${p.resumo}</p>
        <p class="card-pra"><b>Bom pra:</b> ${p.melhorPra}</p>
      </div>
      <div class="card-botoes">
        <button type="button" data-detalhe="${p.id}">Detalhes</button>
        <a href="${linkCompra(p)}" target="_blank" rel="noopener sponsored nofollow">${textoBotao(p)} &rarr;</a>
      </div>
    </article>`;
  }

  function filtrar() {
    const q = normal(estado.busca.trim());
    return PRODUTOS.filter(p => {
      if (estado.cat !== "todos" && p.cat !== estado.cat) return false;
      if (estado.gratis && !p.gratis) return false;
      if (!q) return true;
      if (q.includes("grat") && p.gratis) return true;
      const alvo = normal([p.nome, p.resumo, p.melhorPra, CATEGORIAS[p.cat].nome, ...p.pontos].join(" "));
      return q.split(/\s+/).every(t => alvo.includes(t));
    });
  }

  function desenhar() {
    const lista = filtrar();
    grade.innerHTML = lista.map(cardHTML).join("");
    $("#contagem").textContent = lista.length === 1 ? "1 produto" : `${lista.length} produtos`;
    $("#vazio").hidden = lista.length > 0;
    $$(".chip").forEach(ch => ch.setAttribute("aria-selected", ch.dataset.cat === estado.cat));
  }

  const chips = $("#chips");
  const contaCat = c => PRODUTOS.filter(p => p.cat === c).length;
  chips.innerHTML =
    `<button class="chip" role="tab" data-cat="todos">Todos <small>${PRODUTOS.length}</small></button>` +
    Object.entries(CATEGORIAS).map(([k, c]) =>
      `<button class="chip" role="tab" data-cat="${k}">${c.curto} <small>${contaCat(k)}</small></button>`).join("");
  chips.addEventListener("click", e => {
    const b = e.target.closest(".chip"); if (!b) return;
    estado.cat = b.dataset.cat; desenhar();
  });
  $("#busca").addEventListener("input", e => { estado.busca = e.target.value; desenhar(); });
  $("#so-gratis").addEventListener("change", e => { estado.gratis = e.target.checked; desenhar(); });
  $$("[data-busca]").forEach(a => a.addEventListener("click", e => {
    e.preventDefault(); $("#busca").value = a.dataset.busca; estado.busca = a.dataset.busca; desenhar();
  }));
  $$("[data-filtro]").forEach(a => a.addEventListener("click", () => {
    estado.cat = a.dataset.filtro; estado.busca = ""; $("#busca").value = ""; desenhar();
  }));
  desenhar();

  /* ---------- painel de detalhes ---------- */
  const painel = $("#painel");
  let ultimoFoco = null;

  function abrir(id) {
    const p = porId[id]; if (!p) return;
    const c = CATEGORIAS[p.cat];
    const parecidos = PRODUTOS.filter(x => x.cat === p.cat && x.id !== p.id).slice(0, 3);
    $("#painel-conteudo").innerHTML = `
      <div class="painel-capa" style="background:${c.cor}">
        ${icone(p.cat, 38)}
        <span class="card-sigla" aria-hidden="true">${p.sigla}</span>
        <span class="card-cat">${c.nome}${p.gratis ? " · tem versão grátis" : ""}</span>
      </div>
      <div class="painel-corpo">
        <h2 id="painel-titulo">${p.nome}</h2>
        <p class="lead">${p.resumo}</p>
        <h4>Por que vale</h4>
        <ul class="lista-pontos">${p.pontos.map(t => `<li>${t}</li>`).join("")}</ul>
        <h4>Fica de olho</h4>
        <p class="atencao">${p.atencao}</p>
        <h4>Melhor pra</h4>
        <p style="margin:0">${p.melhorPra}.</p>
        ${parecidos.length ? `<h4>Compare com</h4><div class="parecidos">${parecidos.map(x =>
          `<button type="button" data-detalhe="${x.id}">${x.nome}<span>ver &rarr;</span></button>`).join("")}</div>` : ""}
      </div>
      <div class="painel-comprar">
        <small>${p.amazon ? "Preço e frete calculados na Amazon." : "Você compra no site oficial, com garantia da marca."}</small>
        <a class="btn btn-escuro" href="${linkCompra(p)}" target="_blank" rel="noopener sponsored nofollow">${textoBotao(p)} &rarr;</a>
      </div>`;
    if (painel.hidden) ultimoFoco = document.activeElement;
    painel.hidden = false;
    document.body.style.overflow = "hidden";
    $(".painel-caixa").scrollTop = 0;
    $(".painel-x").focus();
    history.replaceState(null, "", "#p/" + p.id);
  }
  function fechar() {
    painel.hidden = true;
    document.body.style.overflow = "";
    history.replaceState(null, "", location.pathname + location.search);
    if (ultimoFoco) ultimoFoco.focus();
  }
  document.addEventListener("click", e => {
    const d = e.target.closest("[data-detalhe]");
    if (d) { abrir(d.dataset.detalhe); return; }
    if (e.target.closest("[data-fechar]")) fechar();
    const cmp = e.target.closest("[data-comprar]");
    if (cmp) { e.preventDefault(); window.open(linkCompra(porId[cmp.dataset.comprar]), "_blank", "noopener"); }
  });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !painel.hidden) fechar(); });
  const m = location.hash.match(/^#p\/(.+)$/);
  if (m) abrir(m[1]);

  /* ---------- ficha do visitante (IP) ---------- */
  const hora = new Date();
  $("#ficha-hora").textContent = hora.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  const ua = navigator.userAgent;
  const so = /iPhone|iPad/.test(ua) ? "iPhone/iPad" : /Android/.test(ua) ? "Android" : /Mac/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : "—";
  const nav = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /SamsungBrowser/.test(ua) ? "Samsung Internet" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "navegador";
  $("#ip-aparelho").textContent = `${so} · ${nav}`;

  const marcar = (exposto) => {
    const c = $("#carimbo");
    c.textContent = exposto ? "exposto" : "protegido?";
    c.classList.toggle("ok", !exposto);
    c.classList.add("ver");
    $("#ip-status").innerHTML = exposto
      ? '<span style="color:var(--laranja)">não, IP visível</span>'
      : '<span style="color:var(--verde)">parece VPN/servidor</span>';
  };
  const ehDatacenter = org => /hosting|cloud|datacenter|data center|vpn|digitalocean|amazon|google|microsoft|ovh|hetzner|m247|linode|akamai|leaseweb|choopa|vultr/i.test(org || "");

  async function consultar() {
    try {
      const r = await fetch("https://ipapi.co/json/", { cache: "no-store" });
      if (!r.ok) throw 0;
      const d = await r.json();
      if (!d.ip) throw 0;
      $("#ip-ip").textContent = d.ip;
      $("#ip-cidade").textContent = [d.city, d.region_code || d.region].filter(Boolean).join(" / ") || "—";
      $("#ip-org").textContent = (d.org || "—").replace(/^AS\d+\s*/, "");
      marcar(!ehDatacenter(d.org));
    } catch {
      try {
        const r = await fetch("https://api.ipify.org?format=json");
        const d = await r.json();
        $("#ip-ip").textContent = d.ip;
        $("#ip-cidade").textContent = "visível para os sites";
        $("#ip-org").textContent = "visível para os sites";
        marcar(true);
      } catch {
        $("#ip-ip").textContent = "oculto pelo navegador";
        $("#ip-cidade").textContent = "—"; $("#ip-org").textContent = "—";
      }
    }
  }
  consultar();

  /* ---------- teste: qual proteção você precisa ---------- */
  const PERGUNTAS = [
    { t: "O que você mais usa?", o: [
      ["celular", "Quase só o celular"],
      ["pc", "Computador ou notebook, além do celular"],
      ["trabalho", "Uso pra trabalhar, com dados de clientes ou da empresa"] ] },
    { t: "Quem mora com você?", o: [
      ["so", "Moro sozinho(a)"],
      ["casal", "Casal, sem crianças"],
      ["filhos", "Tenho filhos que usam celular ou tablet"] ] },
    { t: "Quanto quer gastar?", o: [
      ["zero", "Nada, só o que for grátis"],
      ["pouco", "Pouco, só o essencial"],
      ["completo", "Quero ficar bem protegido(a)"] ] },
  ];
  const resp = [];
  const corpo = $("#teste-corpo");
  const passos = $$("#teste-passos li");

  function mostrarPergunta(i) {
    passos.forEach((li, k) => { li.className = k < i ? "feito" : k === i ? "ativo" : ""; });
    const q = PERGUNTAS[i];
    corpo.innerHTML = `<div class="pergunta"><h3>${q.t}</h3><div class="opcoes">${
      q.o.map(([v, txt], k) => `<button class="opcao" data-v="${v}"><b>${String.fromCharCode(97 + k)})</b><span>${txt}</span></button>`).join("")
    }</div></div>`;
    $$(".opcao", corpo).forEach(b => b.addEventListener("click", () => {
      resp[i] = b.dataset.v;
      i + 1 < PERGUNTAS.length ? mostrarPergunta(i + 1) : mostrarResultado();
    }));
  }

  function mostrarResultado() {
    passos.forEach(li => li.className = "feito");
    const [uso, casa, verba] = resp;
    const itens = [];
    const add = (id, papel) => itens.push({ p: porId[id], papel });

    if (verba === "zero") {
      add("bitwarden", "Obrigatório · senhas");
      add("protonvpn", "Pra Wi-Fi público · VPN");
      if (uso !== "celular") add("malwarebytes", "Faxina no PC · antivírus");
      if (casa === "filhos") add("safekids", "Crianças · controle");
    } else if (verba === "pouco") {
      add("bitwarden", "Obrigatório · senhas");
      add(casa === "so" ? "nordvpn" : "surfshark", casa === "so" ? "VPN" : "VPN pra casa toda");
      if (uso !== "celular") add(uso === "trabalho" ? "eset" : "bitdefender", "Antivírus");
      if (casa === "filhos") add("qustodio", "Crianças · tempo de tela");
    } else {
      if (uso === "trabalho") { add("norton360", "Antivírus + VPN + backup"); add("1password", "Senhas"); add("backblaze", "Backup automático"); }
      else { add("bitdefender", "Antivírus"); add(casa === "so" ? "nordvpn" : "surfshark", "VPN"); add("1password", "Senhas"); }
      add("yubikey", "Trava extra nas contas");
      if (casa === "filhos") add("qustodio", "Crianças · tempo de tela");
    }
    corpo.innerHTML = `
      <div class="resultado">
        <h3>Sua lista</h3>
        <p>${verba === "zero" ? "Tudo grátis. Dá pra se proteger bem sem gastar." : "Na ordem de importância. Se for comprar só um, comece pelo primeiro."}</p>
        <div class="res-lista">${itens.map(({ p, papel }) => `
          <div class="res-item"><div><small>${papel}</small><strong>${p.nome}</strong></div>
          <a href="${linkCompra(p)}" target="_blank" rel="noopener sponsored nofollow">${verba === "zero" ? "Baixar" : textoBotao(p)} &rarr;</a></div>`).join("")}
        </div>
        <button class="refazer" type="button">Refazer o teste</button>
      </div>`;
    $(".refazer", corpo).addEventListener("click", () => mostrarPergunta(0));
  }
  mostrarPergunta(0);

  /* ---------- menu celular ---------- */
  const mb = $(".menu-btn"), menu = $("#menu");
  mb.addEventListener("click", () => {
    const aberto = menu.classList.toggle("aberto");
    mb.setAttribute("aria-expanded", aberto);
  });
  $$("#menu a").forEach(a => a.addEventListener("click", () => { menu.classList.remove("aberto"); mb.setAttribute("aria-expanded", false); }));

  /* ---------- rodapé e contato ---------- */
  $("#total-prod").textContent = PRODUTOS.length;
  $("#ano").textContent = new Date().getFullYear();
  $("#rodape-cats").innerHTML = Object.entries(CATEGORIAS).map(([k, c]) =>
    `<li><a href="#loja" data-filtro2="${k}">${c.nome}</a></li>`).join("");
  $$("[data-filtro2]").forEach(a => a.addEventListener("click", () => { estado.cat = a.dataset.filtro2; desenhar(); }));
  const em = $("#email-rodape"); em.textContent = CONFIG.email; em.href = "mailto:" + CONFIG.email;
  const zap = $("#btn-zap");
  if (CONFIG.whatsapp) {
    zap.href = `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent("Oi! Vim pelo site Trinco e queria uma indicação de proteção.")}`;
  } else {
    zap.href = "mailto:" + CONFIG.email; zap.textContent = "Mandar e-mail";
  }
})();
