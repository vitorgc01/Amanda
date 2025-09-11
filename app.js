import { initializeApp } from "https://www.gstatic.com/firebasejs/10.1.0/firebase-app.js";
import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  updateDoc,
  doc,
} from "https://www.gstatic.com/firebasejs/10.1.0/firebase-firestore.js";

// Config Firebase
const firebaseConfig = {
  apiKey: "AIzaSyAO2kIr16ryS71eLiFC1Qe_Y_1lKsZcTPA",
  authDomain: "advamanda-77fc6.firebaseapp.com",
  projectId: "advamanda-77fc6",
  storageBucket: "advamanda-77fc6.appspot.com",
  messagingSenderId: "294197509628",
  appId: "1:294197509628:web:09deedda24eba93d29c679",
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

document.addEventListener("DOMContentLoaded", () => {
  // ---------------- NAVBAR -----------------
  const tabs = document.querySelectorAll(".tab-btn");
  const sections = document.querySelectorAll(".tab");
  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      tabs.forEach((t) => t.classList.remove("active"));
      sections.forEach((s) => s.classList.remove("active"));
      tab.classList.add("active");
      document.getElementById(tab.dataset.tab).classList.add("active");
    });
  });

  // ---------------- MODAL -----------------
  const modal = document.getElementById("modalForm");
  const abrirForm = document.getElementById("abrirForm");
  const fecharModal = document.getElementById("fecharModal");
  abrirForm.onclick = () => (modal.style.display = "flex");
  fecharModal.onclick = () => (modal.style.display = "none");
  window.onclick = (e) => {
    if (e.target == modal) modal.style.display = "none";
  };

  // ---------------- CLIENTES -----------------
  const form = document.getElementById("clienteForm");
  const clientesTableBody = document.getElementById("clientesTableBody");
  const faturamentoEl = document.getElementById("faturamento");
  const financeiroTableBody = document.getElementById("financeiroTableBody");

  const colunas = [
    "nome","tipoCliente","cpf","telefone","categoria","tipoServico",
    "dataAtendimento","processo","statusCliente","statusServico","data",
    "estadoCivil","profissao","origem","tipoProcesso","parteProcesso",
    "estado","cidade","observacoes","lembretes","agendamento",
    "senhaInss","statusPagamento","formaPagamento","valor","numParcelas"
  ];

  // ---------------- GRÁFICO -----------------
  const ctx = document.getElementById("grafico1").getContext("2d");
  window.clientesChart = new Chart(ctx, {
    type: "bar",
    data: {
      labels: ["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"],
      datasets: [{ label: "Novos Clientes", data: Array(12).fill(0), backgroundColor: "#1e3a8a" }],
    },
    options: { responsive: true, maintainAspectRatio: false, scales:{y:{beginAtZero:true,ticks:{stepSize:1}}} },
  });

  // ---------------- PARCELAS AUTOMÁTICAS -----------------
  const numParcelasInput = document.getElementById("numParcelas");
  const valorInput = document.getElementById("valor");
  const parcelasContainer = document.getElementById("parcelasContainer");
  const dataAtendimentoInput = document.getElementById("dataAtendimento");

  numParcelasInput.addEventListener("input", gerarCamposParcelas);
  dataAtendimentoInput.addEventListener("change", gerarCamposParcelas);

  function gerarCamposParcelas() {
    parcelasContainer.innerHTML = "";
    const numParcelas = parseInt(numParcelasInput.value) || 1;
    const valor = parseFloat(valorInput.value) || 0;
    const primeiraData = dataAtendimentoInput.value;
    if (!primeiraData) return;

    const dataInicial = new Date(primeiraData);
    for (let i = 0; i < numParcelas; i++) {
      const venc = new Date(dataInicial);
      venc.setMonth(venc.getMonth() + i);
      const vencStr = venc.toISOString().split("T")[0];

      const label = document.createElement("label");
      label.textContent = `Parcela ${i+1} - Vencimento:`;

      const input = document.createElement("input");
      input.type = "date";
      input.id = `dataParcela${i+1}`;
      input.value = vencStr;

      parcelasContainer.append(label, input);
    }
  }

  // ---------------- SALVAR CLIENTE -----------------
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const data = {};
    form.querySelectorAll("input, select, textarea").forEach((i) => data[i.id] = i.value);

    // Criar parcelas
    const numParcelas = parseInt(data.numParcelas) || 1;
    const valorTotal = parseFloat(data.valor) || 0;
    const parcelas = [];
    for(let i=0;i<numParcelas;i++){
      const dataVenc = form.querySelector(`#dataParcela${i+1}`)?.value || "";
      parcelas.push({ valor:(valorTotal/numParcelas).toFixed(2), dataVencimento:dataVenc, status:"Pendente" });
    }
    data.parcelas = parcelas;

    try{
      await addDoc(collection(db,"clientes"),data);
      modal.style.display = "none";
      form.reset();
      parcelasContainer.innerHTML = "";
      carregarClientes();
      carregarAgenda();
    }catch(err){ console.error(err); }
  });

  // ---------------- CARREGAR CLIENTES -----------------
  async function carregarClientes(){
    clientesTableBody.innerHTML = "";
    financeiroTableBody.innerHTML = "";
    faturamentoEl.textContent = "R$ 0,00";
    let faturamento = 0;

    const clientesPorMes = Array.from({length:12},()=>new Set());

    const snap = await getDocs(collection(db,"clientes"));
    snap.forEach((docSnap)=>{
      const c = docSnap.data();
      const tr = document.createElement("tr");

      colunas.forEach(key=>{
        const td = document.createElement("td");
        let valor = c[key] || "";

        if((key.toLowerCase().includes("data") || key.toLowerCase()==="agendamento") && valor){
          if(typeof valor==="string"){ 
            const parts = valor.split("-"); 
            if(parts.length===3) valor = `${parts[2]}/${parts[1]}/${parts[0]}`; 
          }
        }

        if(key==="valor" && valor){
          valor = parseFloat(valor.replace(",",".")).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
        }

        td.textContent = valor;
        tr.appendChild(td);
      });
      clientesTableBody.appendChild(tr);

      // Faturamento só soma parcelas pagas
      if(Array.isArray(c.parcelas)){
        c.parcelas.forEach((p,idx)=>{
          if(p.status==="Pago") faturamento += parseFloat(p.valor);
          const trFin = document.createElement("tr");
          const tdNome = document.createElement("td"); tdNome.textContent = c.nome;
          const tdParcela = document.createElement("td"); tdParcela.textContent = `Parcela ${idx+1}`;
          const tdValor = document.createElement("td"); tdValor.textContent = parseFloat(p.valor).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
          const tdData = document.createElement("td"); tdData.textContent = p.dataVencimento?p.dataVencimento.split("-").reverse().join("/"):"";
          const tdStatus = document.createElement("td"); tdStatus.textContent = p.status;
          const tdAcoes = document.createElement("td");

          if (p.status !== "Pago") {
            const btn = document.createElement("button");
            btn.textContent = "Marcar como Pago";
            btn.onclick = async () => {
              document.getElementById("loadingOverlay").style.display = "flex";
              p.status = "Pago";
              p.dataPagamento = new Date().toISOString().split("T")[0];
              await updateDoc(doc(db, "clientes", docSnap.id), { parcelas: c.parcelas });
              document.getElementById("loadingOverlay").style.display = "none";
              carregarClientes();
            };
            tdAcoes.appendChild(btn);
          }

          trFin.append(tdNome,tdParcela,tdValor,tdData,tdStatus,tdAcoes);
          financeiroTableBody.appendChild(trFin);
        });
      }

      // Contagem de novos clientes por mês
      if(c.dataAtendimento){
        const dt = new Date(c.dataAtendimento);
        const mes = dt.getMonth();
        clientesPorMes[mes].add(c.nome);
      }
    });

    // Atualiza faturamento
    faturamentoEl.textContent = faturamento.toLocaleString("pt-BR",{style:"currency",currency:"BRL"});

    // Atualiza gráfico
    if(window.clientesChart){
      window.clientesChart.data.datasets[0].data = clientesPorMes.map(s=>s.size);
      window.clientesChart.update();
    }
  }

  // ---------------- AGENDA -----------------
  const calendarGrid = document.getElementById("calendarGrid");
  const monthYear = document.getElementById("monthYear");
  const prevMonth = document.getElementById("prevMonth");
  const nextMonth = document.getElementById("nextMonth");
  const listaAtendimentosDia = document.getElementById("listaAtendimentosDia");
  let current = new Date();

  async function carregarAgenda(){
    const snapshot = await getDocs(collection(db,"clientes"));
    const eventos = [];
    snapshot.forEach(doc=>{
      const c = doc.data();
      if(c.agendamento) eventos.push({nome:c.nome,data:c.agendamento});
    });
    gerarCalendario(eventos);
  }

  function gerarCalendario(eventos){
    calendarGrid.innerHTML="";
    const year=current.getFullYear();
    const month=current.getMonth();
    monthYear.textContent=`${current.toLocaleString("pt-BR",{month:"long"})} ${year}`;

    const firstDay=new Date(year,month,1).getDay();
    const lastDate=new Date(year,month+1,0).getDate();

    for(let i=0;i<firstDay;i++) calendarGrid.appendChild(document.createElement("div"));
    for(let d=1;d<=lastDate;d++){
      const div=document.createElement("div");
      div.textContent=d;
      const fullDate=new Date(year,month,d).toISOString().split("T")[0];
      if(fullDate===new Date().toISOString().split("T")[0]) div.classList.add("today");
      if(eventos.some(e=>e.data===fullDate)) div.classList.add("has-event");
      div.addEventListener("click",()=>mostrarAtendimentosDoDia(fullDate,eventos));
      calendarGrid.appendChild(div);
    }
  }

  function mostrarAtendimentosDoDia(data,eventos){
    listaAtendimentosDia.innerHTML="";
    const atendimentos = eventos.filter(e=>e.data===data);
    if(!atendimentos.length) listaAtendimentosDia.innerHTML="<li>Sem atendimentos</li>";
    atendimentos.forEach(a=>{
      const parts=a.data.split("-");
      const dataFormatada=`${parts[2]}/${parts[1]}/${parts[0]}`;
      const li=document.createElement("li");
      li.textContent=`${a.nome} - ${dataFormatada}`;
      listaAtendimentosDia.appendChild(li);
    });
  }

  prevMonth.addEventListener("click",()=>{ current.setMonth(current.getMonth()-1); carregarAgenda(); });
  nextMonth.addEventListener("click",()=>{ current.setMonth(current.getMonth()+1); carregarAgenda(); });

  carregarClientes();
  carregarAgenda();
});
