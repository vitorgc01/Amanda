// app.js (completo e revisado)
// usa Firebase v10.x e Chart.js (já incluídos no HTML)
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.1.0/firebase-app.js";
import {
  getFirestore,
  collection,
  addDoc,
  getDocs
} from "https://www.gstatic.com/firebasejs/10.1.0/firebase-firestore.js";

/* ======= Config Firebase ======= */
const firebaseConfig = {
  apiKey: "AIzaSyAO2kIr16ryS71eLiFC1Qe_Y_1lKsZcTPA",
  authDomain: "advamanda-77fc6.firebaseapp.com",
  projectId: "advamanda-77fc6",
  storageBucket: "advamanda-77fc6.appspot.com",
  messagingSenderId: "294197509628",
  appId: "1:294197509628:web:09deedda24eba93d29c679"
};
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

/* ======= Utilitários ======= */
// Formata YYYY-MM-DD (ou ISO completo) para DD/MM/YYYY
function formatarDataISOparaBR(valor) {
  if (!valor) return "";
  if (typeof valor !== "string") {
    // se for Date
    if (valor instanceof Date) {
      const d = valor;
      return `${String(d.getDate()).padStart(2,"0")}/${String(d.getMonth()+1).padStart(2,"0")}/${d.getFullYear()}`;
    }
    return String(valor);
  }
  // extrair a primeira parte YYYY-MM-DD de formatos como 2025-09-17T00:00:00Z
  const m = valor.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  return valor;
}

// Parseia valores monetários (aceita "1.234,56" ou "1234.56" ou "1234")
function parseValorToFloat(str) {
  if (str == null) return 0;
  if (typeof str === "number") return str;
  let s = String(str).trim();
  if (s === "") return 0;
  // remove moeda e espaços
  s = s.replace(/[R$\s]/g, "");
  // se contém vírgula e ponto, assume formato BR (1.234,56) -> remove pontos, troca vírgula por ponto
  if (s.indexOf(",") > -1 && s.indexOf(".") > -1) {
    s = s.replace(/\./g, "").replace(",", ".");
  } else if (s.indexOf(",") > -1 && s.indexOf(".") === -1) {
    // apenas vírgula (1234,56)
    s = s.replace(",", ".");
  } // else já em ponto (1234.56) ou inteiro
  const f = parseFloat(s);
  return isNaN(f) ? 0 : f;
}

/* ======= Inicialização DOMContentLoaded ======= */
document.addEventListener("DOMContentLoaded", () => {

  /* ======= Seletores (IDs conforme seu HTML enviado) ======= */
  const tabButtons = document.querySelectorAll(".tab-btn");
  const tabSections = document.querySelectorAll(".tab");
  const abrirFormBtn = document.getElementById("abrirForm");
  const fecharModalSpan = document.getElementById("fecharModal");
  const modal = document.getElementById("modalForm");
  const clienteForm = document.getElementById("clienteForm");
  const listaClientesTbody = document.getElementById("listaClientes") // seu tbody (recomendado)
    || document.querySelector("#tabelaClientes tbody")
    || (function(){ // fallback: tenta criar tbody se necessário
      const tabela = document.getElementById("tabelaClientes") || document.querySelector("table");
      if (!tabela) return null;
      let tb = tabela.querySelector("tbody");
      if (!tb) { tb = document.createElement("tbody"); tabela.appendChild(tb); }
      return tb;
    })();

  const faturamentoEl = document.getElementById("faturamento"); // elemento onde mostra faturamento (Home)
  const graficoCanvas = document.getElementById("grafico1"); // canvas do gráfico
  const calendarGrid = document.getElementById("calendarGrid");
  const monthYearEl = document.getElementById("monthYear");
  const prevMonthBtn = document.getElementById("prevMonth");
  const nextMonthBtn = document.getElementById("nextMonth");
  const listaAtendimentosDia = document.getElementById("listaAtendimentosDia");

  // Verificações mínimas para não quebrar se algo faltar
  if (!listaClientesTbody) console.warn("tbody da tabela de clientes não encontrado (id='listaClientes').");
  if (!faturamentoEl) console.warn("Elemento de faturamento (id='faturamento') não encontrado.");
  if (!graficoCanvas) console.warn("Canvas do gráfico (id='grafico1') não encontrado.");
  if (!clienteForm) console.warn("Formulário de cliente (id='clienteForm') não encontrado.");

  /* ======= Ordem das colunas (garante posição correta) ======= */
  const colunas = [
    "nome","tipoCliente","cpf","telefone","categoria","tipoServico","dataAtendimento",
    "processo","statusCliente","statusServico","data","estadoCivil","profissao",
    "origem","tipoProcesso","parteProcesso","estado","cidade","observacoes",
    "lembretes","agendamento","senhaInss","statusPagamento","formaPagamento","valor"
  ];

  /* ======= Navegação entre abas (segura) ======= */
  (function initTabs(){
    // ativa a primeira aba se nenhuma estiver ativa
    if (!document.querySelector(".tab.active")) {
      const firstTab = document.querySelector(".tab");
      if (firstTab) firstTab.classList.add("active");
    }
    tabButtons.forEach(btn=>{
      btn.addEventListener("click", ()=>{
        tabButtons.forEach(b=>b.classList.remove("active"));
        tabSections.forEach(s=>s.classList.remove("active"));
        btn.classList.add("active");
        const id = btn.dataset.tab;
        const sec = document.getElementById(id);
        if (sec) sec.classList.add("active");
      });
    });
  })();

  /* ======= Modal simples ======= */
  if (abrirFormBtn && modal) abrirFormBtn.addEventListener("click", ()=> modal.style.display = "flex");
  if (fecharModalSpan && modal) fecharModalSpan.addEventListener("click", ()=> modal.style.display = "none");
  window.addEventListener("click", (e)=> { if (modal && e.target === modal) modal.style.display = "none"; });

  /* ======= Gráfico (inicializa vazio e global) ======= */
  let clientesChart = null;
  if (graficoCanvas) {
    const ctx = graficoCanvas.getContext("2d");
    clientesChart = new Chart(ctx, {
      type: "bar",
      data: {
        labels: ["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"],
        datasets: [{ label: "Novos Clientes", data: new Array(12).fill(0), backgroundColor: "#1e3a8a" }]
      },
      options: { responsive:true, maintainAspectRatio:false, scales:{ y:{ beginAtZero:true } } }
    });
    // expõe globalmente caso código antigo espere window.clientesChart
    window.clientesChart = clientesChart;
  }

  /* ======= Função principal: carregar clientes, preencher tabela, faturamento e gráfico ======= */
  async function carregarClientes() {
    if (!listaClientesTbody) return;
    listaClientesTbody.innerHTML = "";
    // array para clientes por mês (index 0 -> Jan ... index 11 -> Dez)
    const clientesPorMes = new Array(12).fill(0);
    let faturamentoTotal = 0; // soma de todos valores (ou altere lógica se quiser filtrar por mês)

    try {
      const snapshot = await getDocs(collection(db, "clientes"));
      snapshot.forEach(doc => {
        const c = doc.data() || {};
        const tr = document.createElement("tr");

        // cria células na ordem das colunas definidas
        colunas.forEach(colKey => {
          const td = document.createElement("td");
          let raw = c[colKey];

          // se coluna é data ou agendamento -> formatar
          if ((colKey.toLowerCase().includes("data") || colKey.toLowerCase() === "agendamento") && raw) {
            // raw geralmente 'YYYY-MM-DD' (string) ou algo similar
            td.textContent = formatarDataISOparaBR(raw);
            // também contabiliza para o gráfico: usa a data raw (YYYY-MM-DD)
            const m = String(raw).match(/^(\d{4})-(\d{2})-(\d{2})/);
            if (m) {
              const mesIndex = parseInt(m[2], 10) - 1;
              if (!isNaN(mesIndex) && mesIndex >=0 && mesIndex <12) clientesPorMes[mesIndex] += 1;
            }
          } else if (colKey === "valor") {
            // mostrar valor (formatado com 2 decimais) e somar
            const f = parseValorToFloat(raw);
            faturamentoTotal += f;
            // exibir no formato R$ 1.234,56
            td.textContent = `R$ ${f.toFixed(2)}`;
          } else {
            td.textContent = raw != null ? String(raw) : "";
          }
          tr.appendChild(td);
        });

        listaClientesTbody.appendChild(tr);
      });

      // Atualiza faturamento (soma total)
      if (faturamentoEl) faturamentoEl.textContent = `R$ ${faturamentoTotal.toFixed(2)}`;

      // Atualiza gráfico (se existir)
      if (clientesChart) {
        clientesChart.data.datasets[0].data = clientesPorMes;
        clientesChart.update();
      }

    } catch (err) {
      console.error("Erro ao carregar clientes:", err);
    }
  }

  /* ======= Agenda: carrega eventos a partir do campo agendamento ======= */
  let current = new Date();

  async function carregarAgenda() {
    if (!calendarGrid) return;
    try {
      const snapshot = await getDocs(collection(db, "clientes"));
      const eventos = [];
      snapshot.forEach(doc => {
        const c = doc.data();
        // usa somente agendamento (YYYY-MM-DD)
        if (c && c.agendamento) {
          eventos.push({ nome: c.nome || "(sem nome)", data: String(c.agendamento) });
        }
      });
      gerarCalendario(eventos);
    } catch (err) {
      console.error("Erro ao carregar agenda:", err);
    }
  }

  function gerarCalendario(eventos) {
    if (!calendarGrid || !monthYearEl) return;
    calendarGrid.innerHTML = "";
    const year = current.getFullYear();
    const month = current.getMonth();
    monthYearEl.textContent = `${current.toLocaleString('pt-BR',{month:'long'})} ${year}`;

    // primeiro dia da semana do mês (0-dom ... 6-sab)
    const firstDay = new Date(year, month, 1).getDay();
    const lastDate = new Date(year, month+1, 0).getDate();

    // preenche células vazias antes do 1º dia
    for (let i=0;i<firstDay;i++){
      const empty = document.createElement("div");
      calendarGrid.appendChild(empty);
    }

    // preenche dias do mês
    for (let d=1; d<=lastDate; d++){
      const cell = document.createElement("div");
      cell.textContent = d;
      const fullDateISO = new Date(year, month, d).toISOString().split("T")[0];

      if (fullDateISO === new Date().toISOString().split("T")[0]) cell.classList.add("today");
      if (eventos.some(ev => ev.data === fullDateISO)) cell.classList.add("has-event");

      cell.addEventListener("click", ()=> mostrarAtendimentosDoDia(fullDateISO, eventos));
      calendarGrid.appendChild(cell);
    }
  }

  function mostrarAtendimentosDoDia(dateISO, eventos) {
    if (!listaAtendimentosDia) return;
    listaAtendimentosDia.innerHTML = "";
    const itens = eventos.filter(e => e.data === dateISO);
    if (itens.length === 0) {
      listaAtendimentosDia.innerHTML = "<li>Sem atendimentos</li>";
      return;
    }
    itens.forEach(i => {
      const li = document.createElement("li");
      li.textContent = `${i.nome} - ${formatarDataISOparaBR(i.data)}`;
      listaAtendimentosDia.appendChild(li);
    });
  }

  if (prevMonthBtn) prevMonthBtn.addEventListener("click", ()=>{
    current.setMonth(current.getMonth()-1);
    carregarAgenda();
  });
  if (nextMonthBtn) nextMonthBtn.addEventListener("click", ()=>{
    current.setMonth(current.getMonth()+1);
    carregarAgenda();
  });

  /* ======= Salvar cliente (form) ======= */
  if (clienteForm) {
    clienteForm.addEventListener("submit", async (e)=>{
      e.preventDefault();
      // monta objeto com base nos inputs presentes (usa id dos inputs)
      const data = {};
      clienteForm.querySelectorAll("input, select, textarea").forEach(inp => {
        if (inp.id) data[inp.id] = inp.value;
      });
      try {
        await addDoc(collection(db,"clientes"), data);
        if (modal) modal.style.display = "none";
        clienteForm.reset();
        await carregarClientes();
        await carregarAgenda();
      } catch (err) {
        console.error("Erro ao salvar cliente:", err);
        alert("Erro ao salvar cliente. Veja console.");
      }
    });
  }

  /* ======= Inicialização: carrega tudo ======= */
  (async function init(){
    await carregarClientes();
    await carregarAgenda();
  })();

}); // fim DOMContentLoaded
