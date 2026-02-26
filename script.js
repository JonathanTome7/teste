/**
 * MarcenariaPro — script.js
 * Sistema de cálculo e orçamento para móveis planejados
 * Autor: MarcenariaPro System
 * Pronto para expansão futura (ex: visualização 3D, backend)
 */

// ============================================================
// CONFIGURAÇÕES GLOBAIS
// Chapas padrão do mercado brasileiro: 2750mm × 1850mm
// ============================================================
const CONFIG = {
  CHAPA_LARGURA: 2750,   // mm
  CHAPA_ALTURA:  1850,   // mm
  get CHAPA_AREA() { return (this.CHAPA_LARGURA * this.CHAPA_ALTURA) / 1e6; } // m²
};

// ============================================================
// HELPERS — Leitura de campos do formulário
// ============================================================

/** Lê valor numérico de um input; retorna 0 se inválido */
function getNum(id) {
  const val = parseFloat(document.getElementById(id).value);
  return isNaN(val) || val < 0 ? 0 : val;
}

/** Lê a opção selecionada de um <select> e retorna { value, text, dataset } */
function getSelect(id) {
  const el = document.getElementById(id);
  const opt = el.options[el.selectedIndex];
  return {
    value:   opt.value,
    text:    opt.text,
    dataset: opt.dataset
  };
}

/** Formata número como moeda brasileira (R$) */
function brl(val) {
  return val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

/** Formata número como m² com 3 casas decimais */
function m2(val) {
  return val.toFixed(3) + ' m²';
}

// ============================================================
// CÁLCULO DE PEÇAS
// Aplica a subtração de espessura (encaixe de caixaria)
// Lógica padrão de marcenaria:
//   - Laterais: altura total × profundidade (× 2 peças)
//   - Base:     largura interna (largura − 2 × espessura) × profundidade
//   - Tampo:    mesma largura interna × profundidade
//   - Fundo:    largura interna × altura interna
// ============================================================

/**
 * @param {number} alt  - Altura total (mm)
 * @param {number} larg - Largura total (mm)
 * @param {number} prof - Profundidade total (mm)
 * @param {number} esp  - Espessura do MDF (mm)
 * @returns {Object} Objeto com dimensões de cada peça
 */
function calcularPecas(alt, larg, prof, esp) {
  // Medidas internas descontando a espessura do MDF
  const largInterna = larg - 2 * esp;   // largura entre as laterais
  const altInterna  = alt - 2 * esp;    // altura entre tampo e base

  return {
    // Laterais: 2 peças | alt completa × profundidade completa
    lateral: {
      nome: 'Laterais',
      larg: prof,
      alt:  alt,
      qtd:  2,
    },
    // Base: 1 peça | largura interna × profundidade completa
    base: {
      nome: 'Base',
      larg: largInterna,
      alt:  prof,
      qtd:  1,
    },
    // Tampo: 1 peça | igual à base (montagem simétrica)
    tampo: {
      nome: 'Tampo',
      larg: largInterna,
      alt:  prof,
      qtd:  1,
    },
    // Fundo: 1 peça em MDF 6mm (aqui calculamos em área apenas)
    // Usamos 6mm de fundo; para simplificação, dimensão = largura interna × altura interna
    fundo: {
      nome: 'Fundo',
      larg: largInterna,
      alt:  altInterna,
      qtd:  1,
    },
  };
}

/**
 * Calcula a área em m² de uma peça
 * @param {number} largMM
 * @param {number} altMM
 * @param {number} qtd
 */
function areaPeca(largMM, altMM, qtd) {
  return (largMM * altMM * qtd) / 1e6; // converte mm² → m²
}

// ============================================================
// CÁLCULO DE ÁREA TOTAL
// Inclui laterais, base, tampo, fundo + prateleiras + divisórias
// ============================================================

/**
 * @param {Object} pecas     - Resultado de calcularPecas()
 * @param {number} larg      - Largura total (mm)
 * @param {number} esp       - Espessura (mm)
 * @param {number} qtdPrat   - Quantidade de prateleiras
 * @param {number} qtdDiv    - Quantidade de divisórias internas
 * @param {number} alt       - Altura total (mm)
 * @param {number} prof      - Profundidade total (mm)
 * @returns {number} Área total em m²
 */
function calcularAreaTotal(pecas, larg, esp, qtdPrat, qtdDiv, alt, prof) {
  let area = 0;

  // Soma as peças estruturais
  for (const p of Object.values(pecas)) {
    area += areaPeca(p.larg, p.alt, p.qtd);
  }

  // Prateleiras: largura interna × profundidade
  const largInterna = larg - 2 * esp;
  area += areaPeca(largInterna, prof, qtdPrat);

  // Divisórias: mesma altura interna × profundidade
  const altInterna = alt - 2 * esp;
  area += areaPeca(prof, altInterna, qtdDiv);

  return area;
}

// ============================================================
// CÁLCULO DE CHAPAS
// Estimativa com 10% de desperdício
// ============================================================

/**
 * @param {number} areaTotalM2 - Área total das peças em m²
 * @returns {number} Número de chapas (arredondado para cima)
 */
function calcularChapas(areaTotalM2) {
  const DESPERDICIO = 1.10; // 10% de perda por recortes
  return Math.ceil((areaTotalM2 * DESPERDICIO) / CONFIG.CHAPA_AREA);
}

// ============================================================
// CÁLCULO DE FERRAGENS
// Calcula custo total de ferragens conforme tipo e quantidade
// ============================================================

/**
 * @param {string} tipoFerragem - 'comum' | 'amortecedor' | 'corredica'
 * @param {number} custoPorUn   - Custo unitário (R$)
 * @param {number} qtdPortas    - Quantidade de portas
 * @param {number} qtdGavetas   - Quantidade de gavetas
 * @returns {number} Custo total de ferragens (R$)
 */
function calcularFerragens(tipoFerragem, custoPorUn, qtdPortas, qtdGavetas) {
  // Cada porta usa 2 dobradiças; cada gaveta usa 1 par de corrediças
  const dobradicas = qtdPortas * 2;  // 2 dobradiças por porta
  const corredicas  = qtdGavetas;    // 1 par por gaveta

  let total = 0;

  if (tipoFerragem === 'corredica') {
    // Corrediças telescópicas para gavetas + dobradiças comuns para portas
    total += corredicas * custoPorUn;
    total += dobradicas * 12; // dobradiça básica para portas neste caso
  } else {
    // Dobradiças (comum ou amortecedor) para portas + corrediças básicas para gavetas
    total += dobradicas * custoPorUn;
    total += corredicas * 38; // par de corrediças básicas para gavetas
  }

  return total;
}

// ============================================================
// CÁLCULO DO ORÇAMENTO COMPLETO
// ============================================================

/**
 * Monta o orçamento completo com todos os custos e margens
 * @returns {Object|null} Objeto com todos os valores do orçamento
 */
function montarOrcamento() {
  // --- Leitura de dimensões ---
  const alt  = getNum('altura');
  const larg = getNum('largura');
  const prof = getNum('profundidade');
  const esp  = getNum('espessura');

  // Validação básica
  if (!alt || !larg || !prof || !esp) {
    alert('⚠️ Preencha todas as dimensões do móvel!');
    return null;
  }

  // --- Leitura de componentes ---
  const qtdPortas     = getNum('portas');
  const qtdGavetas    = getNum('gavetas');
  const qtdPrateleiras = getNum('prateleiras');
  const qtdDivisorias  = getNum('divisorias');

  // --- Leitura de tipo/material/acabamento ---
  const tipoMovel     = getSelect('tipo-movel');
  const materialSel   = getSelect('material');
  const acabamentoSel = getSelect('acabamento');
  const ferragensSel  = getSelect('ferragens');

  // Multiplicador de custo por tipo de material
  const multMaterial  = parseFloat(materialSel.dataset.mult) || 1;
  // Custo extra por acabamento
  const custoAcabamento = parseFloat(acabamentoSel.dataset.custo) || 0;
  // Custo unitário de ferragem
  const custoFerrUnit  = parseFloat(ferragensSel.dataset.custo) || 12;

  // --- Leitura de custos e margens ---
  const custoPorChapa = getNum('custo-chapa');
  const maoDeObra     = getNum('mao-obra');
  const margemPerc    = getNum('margem');
  const descontoPerc  = getNum('desconto');
  const frete         = getNum('frete');

  // ---- CÁLCULOS DE PEÇAS ----
  const pecas = calcularPecas(alt, larg, prof, esp);

  // ---- ÁREA TOTAL ----
  const areaTotal = calcularAreaTotal(pecas, larg, esp, qtdPrateleiras, qtdDivisorias, alt, prof);

  // ---- CHAPAS ----
  const numChapas = calcularChapas(areaTotal);

  // ---- CUSTO MDF / MATERIAL ----
  // Aplica multiplicador de material sobre o custo por chapa
  const custoMDF = numChapas * custoPorChapa * multMaterial;

  // ---- CUSTO FERRAGENS ----
  const custoFerragens = calcularFerragens(
    ferragensSel.value,
    custoFerrUnit,
    qtdPortas,
    qtdGavetas
  );

  // ---- CUSTO DE PRODUÇÃO TOTAL ----
  // Matéria-prima + ferragens + acabamento + mão de obra + frete
  const custoProducao = custoMDF + custoFerragens + custoAcabamento;
  const custoTotal    = custoProducao + maoDeObra + frete;

  // ---- MARGEM DE LUCRO ----
  const valorLucro = custoTotal * (margemPerc / 100);

  // ---- SUBTOTAL (antes do desconto) ----
  const subtotal = custoTotal + valorLucro;

  // ---- DESCONTO ----
  const valorDesconto = subtotal * (descontoPerc / 100);

  // ---- VALOR FINAL ----
  const valorFinal = subtotal - valorDesconto;

  // Retorna objeto com todos os resultados
  return {
    // Dimensões
    alt, larg, prof, esp,
    // Peças
    pecas,
    qtdPortas, qtdGavetas, qtdPrateleiras, qtdDivisorias,
    // Material
    areaTotal,
    numChapas,
    tipoMovel: tipoMovel.text,
    material:  materialSel.text,
    acabamento: acabamentoSel.text,
    ferragens:  ferragensSel.text,
    // Custos
    custoMDF,
    custoFerragens,
    custoAcabamento,
    custoProducao,
    maoDeObra,
    frete,
    custoTotal,
    // Margens
    margemPerc,
    valorLucro,
    subtotal,
    descontoPerc,
    valorDesconto,
    valorFinal,
  };
}

// ============================================================
// ATUALIZAÇÃO DO PAINEL LATERAL
// ============================================================

/**
 * Escreve os resultados no painel de resumo
 * @param {Object} o - Resultado de montarOrcamento()
 */
function atualizarPainel(o) {
  // Badge tipo de móvel
  document.getElementById('tipo-badge').textContent = o.tipoMovel;

  // --- Peças ---
  const p = o.pecas;
  document.getElementById('r-laterais').textContent =
    `${p.lateral.larg}×${p.lateral.alt}mm ×${p.lateral.qtd}`;
  document.getElementById('r-base').textContent =
    `${p.base.larg}×${p.base.alt}mm`;
  document.getElementById('r-tampo').textContent =
    `${p.tampo.larg}×${p.tampo.alt}mm`;
  document.getElementById('r-fundo').textContent =
    `${p.fundo.larg}×${p.fundo.alt}mm`;
  document.getElementById('r-prat').textContent =
    o.qtdPrateleiras > 0 ? `${o.qtdPrateleiras} peça(s)` : '—';
  document.getElementById('r-div').textContent =
    o.qtdDivisorias > 0 ? `${o.qtdDivisorias} peça(s)` : '—';

  // --- Material ---
  document.getElementById('r-area').textContent     = m2(o.areaTotal);
  document.getElementById('r-chapas').textContent   = `${o.numChapas} chapa(s)`;
  document.getElementById('r-custo-mdf').textContent = brl(o.custoMDF);
  document.getElementById('r-custo-ferragens').textContent = brl(o.custoFerragens);
  document.getElementById('r-acabamento').textContent = o.custoAcabamento > 0
    ? brl(o.custoAcabamento)
    : 'Incluso';

  // --- Custos ---
  document.getElementById('r-custo-total').textContent = brl(o.custoProducao);
  document.getElementById('r-mao-obra').textContent    = brl(o.maoDeObra);
  document.getElementById('r-frete').textContent       = brl(o.frete);
  document.getElementById('r-lucro').textContent =
    `${brl(o.valorLucro)} (${o.margemPerc}%)`;
  document.getElementById('r-subtotal').textContent    = brl(o.subtotal);

  // Desconto
  if (o.descontoPerc > 0) {
    document.getElementById('r-desconto').textContent =
      `− ${brl(o.valorDesconto)} (${o.descontoPerc}%)`;
    document.querySelector('.desconto-row').style.display = 'flex';
  } else {
    document.getElementById('r-desconto').textContent = '—';
    document.querySelector('.desconto-row').style.display = 'none';
  }

  // Total final
  document.getElementById('r-final').textContent = brl(o.valorFinal);

  // Footer com data
  const footer = document.getElementById('painel-footer');
  footer.style.display = 'block';
  document.getElementById('footer-date').textContent =
    'Gerado em ' + new Date().toLocaleString('pt-BR');
}

// ============================================================
// TABELA DE CORTES DETALHADA
// ============================================================

/**
 * Gera a tabela HTML de lista de corte
 * @param {Object} o - Resultado de montarOrcamento()
 */
function gerarTabelaCortes(o) {
  const { pecas, larg, prof, esp, alt, qtdPrateleiras, qtdDivisorias } = o;
  const largInterna = larg - 2 * esp;
  const altInterna  = alt - 2 * esp;

  // Monta array de linhas da tabela
  const linhas = [
    { nome: 'Lateral',    larg: prof,          alt:  o.alt,       qtd: 2 },
    { nome: 'Base',       larg: largInterna,    alt:  prof,        qtd: 1 },
    { nome: 'Tampo',      larg: largInterna,    alt:  prof,        qtd: 1 },
    { nome: 'Fundo',      larg: largInterna,    alt:  altInterna,  qtd: 1 },
  ];

  if (qtdPrateleiras > 0)
    linhas.push({ nome: 'Prateleira', larg: largInterna, alt: prof,        qtd: qtdPrateleiras });

  if (qtdDivisorias > 0)
    linhas.push({ nome: 'Divisória',  larg: prof,        alt: altInterna,  qtd: qtdDivisorias  });

  // Renderiza tbody
  const tbody = document.getElementById('cortes-tbody');
  tbody.innerHTML = '';

  linhas.forEach((l, i) => {
    const area = areaPeca(l.larg, l.alt, l.qtd);
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${String(i + 1).padStart(2, '0')}</td>
      <td>${l.nome}</td>
      <td>${l.larg} mm</td>
      <td>${l.alt} mm</td>
      <td>${l.qtd}</td>
      <td>${area.toFixed(4)} m²</td>
    `;
    tbody.appendChild(tr);
  });

  // Exibe a seção
  document.getElementById('cortes-section').style.display = 'block';

  // Scroll suave até a seção
  setTimeout(() => {
    document.getElementById('cortes-section').scrollIntoView({ behavior: 'smooth' });
  }, 100);
}

// ============================================================
// FUNÇÃO PRINCIPAL — Chamada pelo botão "Gerar Orçamento"
// ============================================================

function calcular() {
  const orcamento = montarOrcamento();
  if (!orcamento) return; // Validação falhou

  atualizarPainel(orcamento);
  gerarTabelaCortes(orcamento);

  // Pequena animação no total final
  const elFinal = document.getElementById('r-final');
  elFinal.style.transform = 'scale(1.06)';
  elFinal.style.transition = 'transform 0.25s ease';
  setTimeout(() => { elFinal.style.transform = 'scale(1)'; }, 250);
}

// ============================================================
// LIMPAR PROJETO
// ============================================================

function limpar() {
  // Reseta inputs numéricos para padrões
  const defaults = {
    altura: '', largura: '', profundidade: '',
    espessura: '18',
    'tipo-movel': 'guarda-roupa',
    material: 'mdf',
    acabamento: 'branco',
    ferragens: 'comum',
    portas: '0', gavetas: '0', prateleiras: '0', divisorias: '0',
    'custo-chapa': '180',
    'mao-obra': '800',
    margem: '35',
    desconto: '0',
    frete: '250',
  };

  for (const [id, val] of Object.entries(defaults)) {
    const el = document.getElementById(id);
    if (el) el.value = val;
  }

  // Reseta painel
  const painelIds = [
    'r-laterais','r-base','r-tampo','r-fundo','r-prat','r-div',
    'r-area','r-chapas','r-custo-mdf','r-custo-ferragens','r-acabamento',
    'r-custo-total','r-mao-obra','r-frete','r-lucro','r-subtotal',
    'r-desconto','r-final',
  ];
  painelIds.forEach(id => {
    document.getElementById(id).textContent = '—';
  });

  document.getElementById('tipo-badge').textContent = '—';
  document.getElementById('painel-footer').style.display = 'none';
  document.getElementById('cortes-section').style.display = 'none';
  document.getElementById('cortes-tbody').innerHTML = '';

  // Volta ao topo
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ============================================================
// AUTO-CALCULAR ao mudar campos (opcional — calcula ao focar fora)
// Descomentar se quiser cálculo em tempo real:
// ============================================================
/*
document.querySelectorAll('input, select').forEach(el => {
  el.addEventListener('change', () => {
    const orcamento = montarOrcamento();
    if (orcamento) {
      atualizarPainel(orcamento);
      gerarTabelaCortes(orcamento);
    }
  });
});
*/

// ============================================================
// INIT — Ao carregar a página
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
  console.log('🪵 MarcenariaPro carregado com sucesso!');
  console.log('📐 Dimensão padrão de chapa:', CONFIG.CHAPA_LARGURA, '×', CONFIG.CHAPA_ALTURA, 'mm');
  console.log('📦 Área de chapa:', CONFIG.CHAPA_AREA.toFixed(3), 'm²');
});
