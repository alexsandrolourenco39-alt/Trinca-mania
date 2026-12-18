(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const porId = Object.fromEntries(CURSOS.map(c => [c.id, c]));
  const brl = v => "R$ " + v.toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const brlCurto = v => Number.isInteger(v) ? "R$ " + v : brl(v);
  const PASSE = "passe-livre";

  /* ---------------- calendário da abertura ---------------- */
  (() => {
    const hoje = new Date();
    const dia = Math.min(hoje.getDate(), 30);
    $("#cal-mes").textContent = hoje.toLocaleDateString("pt-BR", { month: "long" });
    $("#cal-hoje").textContent = dia;
    $("#cal-faltam").textContent = 30 - dia;
    $("#cal-dias").innerHTML = Array.from({ length: 30 }, (_, i) => {
      const n = i + 1;
      return `<span class="cal-dia ${n < dia ? "feito" : n === dia ? "hoje" : ""}">${n}</span>`;
    }).join("");
  })();

  /* ---------------- filtros ---------------- */
  const estado = { prazo: 0, area: "todas" };
  const PRAZOS = [[0, "todos", "os 30 cursos"], [7, "7", "dias"], [14, "14", "dias"], [21, "21", "dias"], [30, "30", "dias"], [60, "60", "dias"]];
  $("#prazos").innerHTML = PRAZOS.map(([v, big, small]) =>
    `<button class="prazo" data-prazo="${v}" aria-pressed="${v === 0}"><strong>${big}</strong><span>${v ? (n => n + (n === 1 ? " curso" : " cursos") + " de " + v + " " + small)(CURSOS.filter(c => c.dias === v).length) : small}</span></button>`).join("");
  $("#prazos").addEventListener("click", e => {
    const b = e.target.closest(".prazo"); if (!b) return;
    estado.prazo = +b.dataset.prazo; desenhar();
    document.getElementById("cursos").scrollIntoView({ behavior: "smooth" });
  });

  $("#areas").innerHTML = `<button class="area" role="tab" data-area="todas">Tudo</button>` +
    Object.entries(AREAS).map(([k, a]) => `<button class="area" role="tab" data-area="${k}"><i style="background:${a.cor}"></i>${a.nome}</button>`).join("");
  $("#areas").addEventListener("click", e => {
    const b = e.target.closest(".area"); if (!b) return;
    estado.area = b.dataset.area; desenhar();
  });

  /* ---------------- cards ---------------- */
  function quadros(c) {
    const total = Math.min(c.dias, 30);
    const cor = AREAS[c.area].cor;
    return `<div class="card-quadros" style="--c:${cor}">${Array.from({ length: total }, (_, i) =>
      `<i class="${i < 2 ? "x" : ""}"></i>`).join("")}</div>`;
  }
  function botaoAdd(c) {
    const tem = carrinho.includes(c.id) || carrinho.includes(PASSE);
    return `<button class="mini cheio ${tem ? "no-carrinho" : ""}" data-add="${c.id}">${tem ? "No carrinho" : "Quero"}</button>`;
  }
  function card(c) {
    const a = AREAS[c.area];
    return `<article class="card">
      ${c.selo ? `<span class="card-selo">${c.selo}</span>` : ""}
      <div class="card-cal">
        <div class="card-prazo"><small style="background:${a.cor}">dias</small><b>${c.dias}</b></div>
        ${quadros(c)}
      </div>
      <div class="card-corpo">
        <p class="card-area" style="color:${a.cor}">${a.nome}</p>
        <h3>${c.titulo}</h3>
        <p class="card-sub">${c.sub}</p>
      </div>
      <div class="card-pe">
        <span class="preco"><small>R$</small>${c.preco}</span>
        <div class="card-botoes">
          <button class="mini" data-ver="${c.id}">Ver o que tem</button>
          ${botaoAdd(c)}
        </div>
      </div>
    </article>`;
  }
  function desenhar() {
    const lista = CURSOS.filter(c =>
      (!estado.prazo || c.dias === estado.prazo) && (estado.area === "todas" || c.area === estado.area));
    $("#grade").innerHTML = lista.length ? lista.map(card).join("")
      : `<p class="vazio" style="grid-column:1/-1">Nenhum curso com esse prazo nessa área. <a href="#" id="limpa">Ver todos</a></p>`;
    const l = $("#limpa"); if (l) l.onclick = e => { e.preventDefault(); estado.prazo = 0; estado.area = "todas"; desenhar(); };
    $("#contagem").textContent = `${lista.length} ${lista.length === 1 ? "curso" : "cursos"}`;
    $$(".prazo").forEach(b => b.setAttribute("aria-pressed", +b.dataset.prazo === estado.prazo));
    $$(".area").forEach(b => b.setAttribute("aria-selected", b.dataset.area === estado.area));
  }

  /* ---------------- modais ---------------- */
  let focoAntes = null;
  function abrirModal(id) {
    const m = document.getElementById(id);
    if ($$(".modal:not([hidden])").length === 0) focoAntes = document.activeElement;
    $$(".modal").forEach(x => { if (x !== m) x.hidden = true; });
    m.hidden = false; document.body.style.overflow = "hidden";
    const f = $(".fechar", m); if (f) f.focus();
  }
  function fecharModais() {
    $$(".modal").forEach(m => m.hidden = true);
    document.body.style.overflow = "";
    if (location.hash.startsWith("#curso/")) history.replaceState(null, "", location.pathname);
    if (focoAntes) focoAntes.focus();
  }
  document.addEventListener("keydown", e => { if (e.key === "Escape") fecharModais(); });

  function verCurso(id) {
    const c = porId[id]; if (!c) return;
    const a = AREAS[c.area];
    const tem = carrinho.includes(c.id) || carrinho.includes(PASSE);
    $("#ficha-conteudo").innerHTML = `
      <div class="ficha-topo">
        <p class="card-area" style="color:${a.cor};margin:0">${a.nome} · ${c.dias} dias</p>
        <h2 id="ficha-tit">${c.titulo}</h2>
        <p>${c.sub}</p>
      </div>
      <div class="ficha-corpo">
        <h4>Pra quem é</h4>
        <p style="margin:0">${c.pra}</p>
        <h4>Como são os ${c.dias} dias</h4>
        <ol class="cronograma">${c.etapas.map(([q, t]) => `<li><b>${q}</b>${t}</li>`).join("")}</ol>
        <h4>Você termina com</h4>
        <ul class="leva">${c.leva.map(x => `<li>${x}</li>`).join("")}</ul>
        ${c.aviso ? `<p class="aviso-saude">${c.aviso}</p>` : ""}
      </div>
      <div class="ficha-pe">
        <span class="preco"><small>R$</small>${c.preco}</span>
        <button class="btn ${tem ? "btn-papel" : "btn-tinta"}" data-add="${c.id}" data-depois="carrinho">${tem ? "Já está no carrinho" : "Colocar no carrinho"}</button>
      </div>`;
    abrirModal("detalhe");
    $("#detalhe .ficha").scrollTop = 0;
    history.replaceState(null, "", "#curso/" + c.id);
  }

  /* ---------------- carrinho ---------------- */
  let carrinho = [];
  try { carrinho = JSON.parse(localStorage.getItem("virada-carrinho") || "[]").filter(id => id === PASSE || porId[id]); } catch { carrinho = []; }
  const salvar = () => { try { localStorage.setItem("virada-carrinho", JSON.stringify(carrinho)); } catch {} };
  const somaTudo = CURSOS.reduce((s, c) => s + c.preco, 0);
  const itensDetalhe = () => carrinho.map(id => id === PASSE
    ? { id, nome: "Passe Livre · todos os cursos", preco: CONFIG.passeLivre, dias: "∞" }
    : { id, nome: porId[id].titulo, preco: porId[id].preco, dias: porId[id].dias });
  const total = () => itensDetalhe().reduce((s, i) => s + i.preco, 0);

  function aviso(txt) {
    const a = $("#aviso"); a.textContent = txt; a.classList.add("ver");
    clearTimeout(aviso.t); aviso.t = setTimeout(() => a.classList.remove("ver"), 2200);
  }
  function atualizarContador() {
    const b = $("#sacola-qtd"); b.textContent = carrinho.length;
    const btn = $("#abrir-sacola"); btn.classList.remove("pulo"); void btn.offsetWidth; btn.classList.add("pulo");
  }
  function adicionar(id) {
    if (carrinho.includes(PASSE)) { aviso("O Passe Livre já inclui todos os cursos"); return false; }
    if (id === PASSE) { carrinho = [PASSE]; aviso("Passe Livre no carrinho"); }
    else if (!carrinho.includes(id)) { carrinho.push(id); aviso("Adicionado ao carrinho"); }
    else return false;
    salvar(); atualizarContador(); desenhar(); return true;
  }
  function remover(id) {
    carrinho = carrinho.filter(x => x !== id); salvar(); atualizarContador(); desenhar(); desenharSacola();
  }

  function desenharSacola() {
    const itens = itensDetalhe();
    if (!itens.length) {
      $("#sacola-itens").innerHTML = `<div class="vazio"><p>vazio por enquanto</p><span>Escolha um curso e ele aparece aqui.</span></div>`;
      $("#sacola-pe").innerHTML = `<button class="btn btn-tinta" data-fechar data-ir="cursos">Ver os cursos</button>`;
      return;
    }
    $("#sacola-itens").innerHTML = itens.map(i => `
      <div class="item">
        <div class="item-prazo"><span>${i.dias}<small>${i.id === PASSE ? "" : "dias"}</small></span></div>
        <div class="item-nome">${i.nome}<button class="item-tirar" data-tirar="${i.id}">tirar</button></div>
        <div class="item-preco">${brlCurto(i.preco)}</div>
      </div>`).join("");
    const t = total();
    const oferta = !carrinho.includes(PASSE) && t >= 40
      ? `<div class="oferta"><strong>Por mais ${brlCurto(Math.max(CONFIG.passeLivre - t, 0))} você leva os 30 cursos.</strong>O Passe Livre custa ${brlCurto(CONFIG.passeLivre)} e substitui o que está no carrinho.<br><button class="mini cheio" data-trocar-passe>Trocar pelo Passe Livre</button></div>`
      : "";
    $("#sacola-pe").innerHTML = `${oferta}
      <div class="total"><span>Total no Pix</span><b>${brl(t)}</b></div>
      <button class="btn btn-tinta" id="finalizar">Finalizar compra</button>`;
  }

  /* ---------------- Pix (BR Code) ---------------- */
  const semAcento = s => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\x20-\x7E]/g, "");
  const campo = (id, v) => id + String(v.length).padStart(2, "0") + v;
  function crc16(str) {
    let crc = 0xFFFF;
    for (let i = 0; i < str.length; i++) {
      crc ^= str.charCodeAt(i) << 8;
      for (let j = 0; j < 8; j++) crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF;
    }
    return crc.toString(16).toUpperCase().padStart(4, "0");
  }
  function pixCopiaECola(valor, txid) {
    const chave = semAcento(CONFIG.pix).trim();
    const nome = semAcento(CONFIG.pixNome).toUpperCase().slice(0, 25) || "VIRADA";
    const cidade = semAcento(CONFIG.pixCidade).toUpperCase().slice(0, 15) || "BRASIL";
    const conta = campo("00", "br.gov.bcb.pix") + campo("01", chave);
    const corpo = campo("00", "01") + campo("26", conta) + campo("52", "0000") + campo("53", "986") +
      campo("54", valor.toFixed(2)) + campo("58", "BR") + campo("59", nome) + campo("60", cidade) +
      campo("62", campo("05", txid.replace(/[^A-Za-z0-9]/g, "").slice(0, 25) || "***")) + "6304";
    return corpo + crc16(corpo);
  }

  function abrirPagamento() {
    if (!carrinho.length) return;
    const itens = itensDetalhe(); const t = total();
    $("#pagar-conteudo").innerHTML = `
      <div class="ficha-corpo">
        <p class="passo-pag">quase lá</p>
        <h2 id="pagar-tit">Pra onde mandamos o curso?</h2>
        <p style="color:var(--tinta-2);margin:0 0 18px">O material chega no WhatsApp que você colocar aqui.</p>
        <form id="form-dados" novalidate>
          <label class="campo"><span>Seu nome</span><input name="nome" required autocomplete="name" placeholder="Como você quer ser chamado(a)"></label>
          <label class="campo"><span>WhatsApp com DDD</span><input name="zap" required inputmode="tel" autocomplete="tel" placeholder="(11) 91234-5678"></label>
          <label class="campo"><span>E-mail (opcional)</span><input name="email" type="email" autocomplete="email" placeholder="voce@email.com"></label>
          <div class="resumo-pedido">${itens.map(i => `<div><span>${i.nome}</span><span>${brlCurto(i.preco)}</span></div>`).join("")}
            <div class="tot"><span>Total</span><span>${brl(t)}</span></div></div>
          <button class="btn btn-tinta" style="width:100%" type="submit">Gerar o Pix</button>
        </form>
      </div>`;
    abrirModal("pagar");
    $("#form-dados").addEventListener("submit", e => {
      e.preventDefault();
      const f = e.target;
      const nome = f.nome.value.trim(), zap = f.zap.value.replace(/\D/g, ""), email = f.email.value.trim();
      if (nome.length < 2) { f.nome.focus(); aviso("Coloca seu nome"); return; }
      if (zap.length < 10) { f.zap.focus(); aviso("Confere o WhatsApp com DDD"); return; }
      mostrarPix({ nome, zap, email, itens, t });
    });
  }

  function mostrarPix(p) {
    const pedido = "V" + Date.now().toString(36).toUpperCase().slice(-6);
    const temPix = !!CONFIG.pix.trim();
    const codigo = temPix ? pixCopiaECola(p.t, pedido) : "";
    let qr = "";
    if (temPix && window.qrcode) {
      const q = qrcode(0, "M"); q.addData(codigo); q.make();
      qr = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
    }
    const msg = `Oi! Acabei de fazer o pedido ${pedido} no site Virada.\n\n` +
      p.itens.map(i => `• ${i.nome} (${brlCurto(i.preco)})`).join("\n") +
      `\n\nTotal: ${brl(p.t)}\nNome: ${p.nome}\nWhatsApp: ${p.zap}${p.email ? "\nE-mail: " + p.email : ""}\n\nSegue o comprovante do Pix:`;
    const destino = CONFIG.whatsapp ? `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(msg)}` : "";

    $("#pagar-conteudo").innerHTML = `
      <div class="ficha-corpo">
        <p class="passo-pag">pedido ${pedido}</p>
        <h2 id="pagar-tit">Agora é só pagar no Pix</h2>
        <p style="color:var(--tinta-2);margin:0 0 18px">Abra o app do seu banco, escolha Pix e leia o QR Code ou cole o código.</p>
        ${temPix ? `
        <div class="pix-caixa">
          <div class="pix-qr">${qr || "<p>QR Code indisponível. Use o copia e cola.</p>"}</div>
          <div>
            <div class="pix-valor">${brl(p.t)}</div>
            <div class="pix-codigo" id="pix-codigo">${codigo}</div>
            <button class="mini cheio" id="copiar">Copiar código Pix</button>
          </div>
        </div>` : `
        <div class="pix-falta"><b>O dono da loja ainda não cadastrou a chave Pix.</b><br>Chama no WhatsApp que a gente te passa os dados pra pagar ${brl(p.t)}.</div>`}
        <p class="passo-pag">depois de pagar</p>
        <p style="margin:0 0 14px;color:var(--tinta-2)">Toque no botão abaixo. O WhatsApp abre com seu pedido escrito, é só anexar o comprovante.</p>
        ${destino ? `<a class="btn btn-amarelo" style="width:100%" href="${destino}" target="_blank" rel="noopener" id="enviar-comp">Enviar comprovante no WhatsApp</a>`
                  : `<p class="pix-falta" style="margin:0">WhatsApp da loja ainda não configurado.</p>`}
      </div>`;
    $("#pagar .ficha").scrollTop = 0;
    const cp = $("#copiar");
    if (cp) cp.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(codigo); }
      catch {
        const r = document.createRange(); r.selectNodeContents($("#pix-codigo"));
        const s = getSelection(); s.removeAllRanges(); s.addRange(r); document.execCommand("copy");
      }
      cp.textContent = "Copiado!"; aviso("Código Pix copiado");
      setTimeout(() => cp.textContent = "Copiar código Pix", 2000);
    });
    const env = $("#enviar-comp");
    if (env) env.addEventListener("click", () => { carrinho = []; salvar(); atualizarContador(); desenhar(); });
  }

  /* ---------------- cliques gerais ---------------- */
  document.addEventListener("click", e => {
    const t = e.target;
    const ver = t.closest("[data-ver]"); if (ver) { verCurso(ver.dataset.ver); return; }
    const add = t.closest("[data-add]");
    if (add) {
      const ok = adicionar(add.dataset.add);
      if (add.dataset.depois === "carrinho" && (ok || carrinho.includes(add.dataset.add) || carrinho.includes(PASSE))) { desenharSacola(); abrirModal("sacola"); }
      return;
    }
    const tirar = t.closest("[data-tirar]"); if (tirar) { remover(tirar.dataset.tirar); return; }
    if (t.closest("[data-trocar-passe]")) { carrinho = []; adicionar(PASSE); desenharSacola(); return; }
    if (t.closest("#finalizar")) { abrirPagamento(); return; }
    if (t.closest("[data-fechar]")) {
      const ir = t.closest("[data-ir]"); fecharModais();
      if (ir) document.getElementById(ir.dataset.ir).scrollIntoView({ behavior: "smooth" });
    }
  });
  $("#abrir-sacola").addEventListener("click", () => { desenharSacola(); abrirModal("sacola"); });
  $("#add-passe").addEventListener("click", () => {
    if (!carrinho.includes(PASSE)) { carrinho = []; adicionar(PASSE); }
    desenharSacola(); abrirModal("sacola");
  });

  /* ---------------- passe livre / rodapé / menu ---------------- */
  $("#passe-preco").textContent = CONFIG.passeLivre;
  $("#passe-soma").textContent = brl(somaTudo);
  $("#ano").textContent = new Date().getFullYear();
  $("#rodape-areas").innerHTML = Object.entries(AREAS).map(([k, a]) => `<li><a href="#cursos" data-area-rodape="${k}">${a.nome}</a></li>`).join("");
  $$("[data-area-rodape]").forEach(l => l.addEventListener("click", () => { estado.area = l.dataset.areaRodape; estado.prazo = 0; desenhar(); }));
  const contato = [];
  if (CONFIG.whatsapp) contato.push(`<a href="https://wa.me/${CONFIG.whatsapp}" target="_blank" rel="noopener">WhatsApp</a>`);
  if (CONFIG.instagram) contato.push(`<a href="https://instagram.com/${CONFIG.instagram}" target="_blank" rel="noopener">@${CONFIG.instagram}</a>`);
  $("#rodape-contato").innerHTML = contato.join(" · ") || "Atendimento pelo WhatsApp depois da compra.";

  const mb = $(".menu-btn"), menu = $("#menu");
  mb.addEventListener("click", () => mb.setAttribute("aria-expanded", menu.classList.toggle("aberto")));
  $$("#menu a").forEach(a => a.addEventListener("click", () => { menu.classList.remove("aberto"); mb.setAttribute("aria-expanded", false); }));

  desenhar();
  $("#sacola-qtd").textContent = carrinho.length;
  const m = location.hash.match(/^#curso\/(.+)$/); if (m) verCurso(m[1]);
})();
