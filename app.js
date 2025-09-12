import { initializeApp } from "https://www.gstatic.com/firebasejs/10.1.0/firebase-app.js";
import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  doc,
} from "https://www.gstatic.com/firebasejs/10.1.0/firebase-firestore.js";

// ---------------- CONFIG FIREBASE ----------------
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
  abrirForm.onclick = () => {
    modal.style.display = "flex";
    form.dataset.editingId = "";
    gerarParcelas();
  };
  fecharModal.onclick = () => (modal.style.display = "none");
  window.onclick = (e) => {
    if (e.target == modal) modal.style.display = "none";
  };

  // ---------------- CLIENTES -----------------
  const form = document.getElementById("clienteForm");
  const clientesTableBody = document.getElementById("clientesTableBody");
  const financeiroTableBody = document.getElementById("financeiroTableBody");
  const faturamentoEl = document.getElementById("faturamento");
  const pendentesHome = document.getElementById("pendentesHome");
  const atendimentosHome = document.getElementById("atendimentosHome");
  const calendarGridHome = document.getElementById("calendarGridHome");

  const parcelasContainer = document.getElementById("parcelasContainer");
  const numParcelasInput = document.getElementById("numParcelas");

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

  // ---------------- GERAR INPUTS DE PARCELAS -----------------
  function gerarParcelas(){
    parcelasContainer.innerHTML = "";
    const n = parseInt(numParcelasInput.value) || 1;
    for(let i=1;i<=n;i++){
      const label = document.createElement("label");
      label.textContent = `Data da Parcela ${i}:`;
      const input = document.createElement("input");
      input.type = "date";
      input.id = `dataParcela${i}`;
      parcelasContainer.appendChild(label);
      parcelasContainer.appendChild(input);
    }
  }
  numParcelasInput.addEventListener("change", gerarParcelas);

  // ---------------- SALVAR CLIENTE -----------------
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const data = {};
    form.querySelectorAll("input, select, textarea").forEach(i => data[i.id] = i.value);

    const numParcelas = parseInt(data.numParcelas) || 1;
    const valorTotal = parseFloat(data.valor) || 0;
    const parcelas = [];
    for(let i=0;i<numParcelas;i++){
      const dataVenc = form.querySelector(`#dataParcela${i+1}`)?.value || "";
      parcelas.push({ valor:(valorTotal/numParcelas).toFixed(2), dataVencimento:dataVenc, status:"Pendente" });
    }
    data.parcelas = parcelas;

    try{
      if(form.dataset.editingId){
        await updateDoc(doc(db,"clientes",form.dataset.editingId), data);
      } else {
        await addDoc(collection(db,"clientes"), data);
      }
      modal.style.display = "none";
      form.reset();
      carregarClientes();
    } catch(err){ console.error(err); }
  });

  // ---------------- CARREGAR CLIENTES -----------------
  async function carregarClientes(){
    clientesTableBody.innerHTML = "";
    financeiroTableBody.innerHTML = "";
    faturamentoEl.textContent = "R$ 0,00";
    pendentesHome.innerHTML = "";
    atendimentosHome.innerHTML = "";
    let faturamento = 0;

    const clientesPorMes = Array.from({length:12},()=>new Set());
    const hoje = new Date().toISOString().split("T")[0];

    const snap = await getDocs(collection(db,"clientes"));
    const eventos = [];

    snap.forEach(docSnap=>{
      const c = docSnap.data();
      c.id = docSnap.id;

      // ---------- TABELA CLIENTES ----------
      const tr = document.createElement("tr");

      // Ações
      const tdAcoes = document.createElement("td");
      const btnEdit = document.createElement("button");
      btnEdit.className="action-btn edit-btn"; btnEdit.innerHTML="✎";
      btnEdit.onclick = ()=>{
        modal.style.display = "flex";
        form.dataset.editingId = c.id;
        Object.keys(c).forEach(k=>{
          const input = document.getElementById(k);
          if(input) input.value = c[k];
        });
        gerarParcelas();
        c.parcelas?.forEach((p,i)=>{
          const dp = document.getElementById(`dataParcela${i+1}`);
          if(dp) dp.value = p.dataVencimento || "";
        });
      };
      const btnDel = document.createElement("button");
      btnDel.className="action-btn delete-btn"; btnDel.innerHTML="X";
      btnDel.onclick = async ()=>{
        if(confirm("Deseja realmente excluir este cliente?")){
          await deleteDoc(doc(db,"clientes",c.id));
          carregarClientes();
        }
      };
      tdAcoes.append(btnEdit, btnDel);
      tr.appendChild(tdAcoes);

      colunas.forEach(key=>{
        const td = document.createElement("td");
        let valor = c[key] || "";
        if((key.toLowerCase().includes("data") || key==="agendamento") && valor){
          const parts = valor.split("-");
          if(parts.length===3) valor = `${parts[2]}/${parts[1]}/${parts[0]}`;
        }
        if(key==="valor" && valor) valor = parseFloat(valor.replace(",",".")).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
        td.textContent = valor;
        tr.appendChild(td);
      });
      clientesTableBody.appendChild(tr);

      // ---------- FINANCEIRO ----------
      if(Array.isArray(c.parcelas)){
        c.parcelas.forEach((p,idx)=>{
          const trFin = document.createElement("tr");
          const tdNome = document.createElement("td"); tdNome.textContent = c.nome;
          const tdParcela = document.createElement("td"); tdParcela.textContent = `Parcela ${idx+1}`;
          const tdValor = document.createElement("td"); tdValor.textContent = parseFloat(p.valor).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
          const tdData = document.createElement("td"); tdData.textContent = p.dataVencimento.split("-").reverse().join("/");
          const tdStatus = document.createElement("td"); tdStatus.textContent = p.status;
          const tdAcoesFin = document.createElement("td");
          const btnPago = document.createElement("button"); btnPago.textContent="Marcar como Pago";
          btnPago.onclick = async ()=>{
            p.status="Pago";
            p.dataPagamento = new Date().toISOString().split("T")[0];
            await updateDoc(doc(db,"clientes",c.id),{ parcelas:c.parcelas });
            carregarClientes();
          };
          tdAcoesFin.appendChild(btnPago);

          if(p.status==="Pago") trFin.classList.add("parcela-paga");
          else if(p.dataVencimento && p.dataVencimento<hoje) trFin.classList.add("parcela-vencida");

          trFin.append(tdNome,tdParcela,tdValor,tdData,tdStatus,tdAcoesFin);
          financeiroTableBody.appendChild(trFin);

          // Home - Pagamentos Pendentes
          if(p.status!=="Pago") {
            const li = document.createElement("li");
            li.textContent=`${c.nome} - ${parseFloat(p.valor).toLocaleString("pt-BR",{style:"currency",currency:"BRL"})} - Venc: ${p.dataVencimento.split("-").reverse().join("/")}`;
            if(p.dataVencimento && p.dataVencimento<hoje) li.style.color="red";
            pendentesHome.appendChild(li);
          }
        });
      }

      // ---------- HOME - ATENDIMENTOS ----------
      if(c.agendamento===hoje){
        const li = document.createElement("li");
        li.textContent=`${c.nome} - ${c.tipoServico||""}`;
        atendimentosHome.appendChild(li);
      }

      // ---------- GRÁFICO ----------
      if(c.dataAtendimento){
        const dt = new Date(c.dataAtendimento);
        const mes = dt.getMonth();
        clientesPorMes[mes].add(c.nome);
      }

      // ---------- AGENDA ----------
      if(c.agendamento) eventos.push({nome:c.nome,data:c.agendamento});
    });

    // Atualiza faturamento
    let faturamentoTotal = 0;
    snap.forEach(docSnap=>{
      const c = docSnap.data();
      c.parcelas?.forEach(p=>{if(p.status==="Pago") faturamentoTotal+=parseFloat(p.valor);});
    });
    faturamentoEl.textContent = faturamentoTotal.toLocaleString("pt-BR",{style:"currency",currency:"BRL"});

    // Atualiza gráfico
    if(window.clientesChart){
      window.clientesChart.data.datasets[0].data = clientesPorMes.map(s=>s.size);
      window.clientesChart.update();
    }

    // ---------- HOME - AGENDA ----------
    gerarCalendarioHome(eventos);
  }

  // ---------------- CALENDÁRIO HOME -----------------
  const current = new Date();
  function gerarCalendarioHome(eventos){
    calendarGridHome.innerHTML="";
    const year=current.getFullYear();
    const month=current.getMonth();
    const firstDay=new Date(year,month,1).getDay();
    const lastDate=new Date(year,month+1,0).getDate();

    for(let i=0;i<firstDay;i++) calendarGridHome.appendChild(document.createElement("div"));
    for(let d=1;d<=lastDate;d++){
      const div=document.createElement("div");
      div.textContent=d;
      const fullDate=new Date(year,month,d).toISOString().split("T")[0];
      if(fullDate===new Date().toISOString().split("T")[0]) div.classList.add("today");
      if(eventos.some(e=>e.data===fullDate)) div.classList.add("has-event");
      calendarGridHome.appendChild(div);
    }
  }

  carregarClientes();
});
