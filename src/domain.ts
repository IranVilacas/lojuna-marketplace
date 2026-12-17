export type Category = 'Todos' | 'Eletrônicos' | 'Casa' | 'Moda' | 'Beleza' | 'Esporte' | 'Games';
export interface Product { id:string; name:string; category:Exclude<Category,'Todos'>; price:number; oldPrice?:number; rating:number; sold:number; stock:number; seller:string; emoji:string; color:string; description:string; freeShipping:boolean; }
export interface CartItem { productId:string; qty:number; }
export interface Order { id:string; items:CartItem[]; subtotal:number; shipping:number; discount:number; total:number; method:string; createdAt:string; status:'confirmado (simulado)'; }

export const PRODUCTS: Product[] = [
 {id:'p1',name:'Fone Bluetooth Pro com cancelamento de ruído',category:'Eletrônicos',price:189.9,oldPrice:299.9,rating:4.8,sold:12400,stock:42,seller:'TechBrasil Oficial',emoji:'🎧',color:'#0f766e',description:'Bluetooth 5.3, 40h de bateria, microfone duplo e estojo de carga rápida.',freeShipping:true},
 {id:'p2',name:'Smartwatch Fit tela AMOLED pulseira esportiva',category:'Eletrônicos',price:249,oldPrice:399,rating:4.7,sold:8300,stock:25,seller:'TechBrasil Oficial',emoji:'⌚',color:'#7c3aed',description:'Monitora sono, batimentos e treinos. Resistente à água.',freeShipping:true},
 {id:'p3',name:'Air fryer digital 5L antiaderente',category:'Casa',price:379.9,oldPrice:549.9,rating:4.9,sold:21000,stock:18,seller:'Casa & Lar',emoji:'🍟',color:'#b45309',description:'8 receitas programadas, cesto removível e desligamento automático.',freeShipping:true},
 {id:'p4',name:'Jogo de panelas antiaderentes 10 peças',category:'Casa',price:289.9,rating:4.6,sold:5400,stock:30,seller:'Casa & Lar',emoji:'🍳',color:'#be123c',description:'Revestimento cerâmico, tampas de vidro e cabos antitérmicos.',freeShipping:false},
 {id:'p5',name:'Tênis corrida leve amortecimento responsivo',category:'Esporte',price:219.9,oldPrice:349.9,rating:4.8,sold:9800,stock:60,seller:'SportMax',emoji:'👟',color:'#0369a1',description:'Cabedal respirável e solado de borracha para treinos diários.',freeShipping:true},
 {id:'p6',name:'Camiseta básica algodão kit 3 unidades',category:'Moda',price:79.9,oldPrice:119.9,rating:4.5,sold:31000,stock:200,seller:'Moda Livre',emoji:'👕',color:'#15803d',description:'Algodão penteado, modelagem regular, cores sortidas.',freeShipping:false},
 {id:'p7',name:'Mochila urbana impermeável porta-notebook 15"',category:'Moda',price:139.9,rating:4.7,sold:6700,stock:45,seller:'Moda Livre',emoji:'🎒',color:'#334155',description:'Bolso antifurto, saída USB e compartimento acolchoado.',freeShipping:true},
 {id:'p8',name:'Kit skincare vitamina C + hidratante',category:'Beleza',price:99.9,oldPrice:159.9,rating:4.8,sold:15200,stock:80,seller:'Beleza Pura',emoji:'🧴',color:'#db2777',description:'Sérum antioxidante e hidratante facial para todos os tipos de pele.',freeShipping:true},
 {id:'p9',name:'Perfume importado 100ml notas cítricas',category:'Beleza',price:329,rating:4.9,sold:4200,stock:12,seller:'Beleza Pura',emoji:'🌸',color:'#9333ea',description:'Fragrância fresca de longa duração, frasco de vidro.',freeShipping:true},
 {id:'p10',name:'Controle sem fio compatível PC e celular',category:'Games',price:179.9,oldPrice:259.9,rating:4.7,sold:11800,stock:55,seller:'GameZone',emoji:'🎮',color:'#1d4ed8',description:'Vibração dupla, bateria recarregável e baixa latência.',freeShipping:true},
 {id:'p11',name:'Teclado mecânico RGB switch silencioso',category:'Games',price:229.9,rating:4.8,sold:7600,stock:28,seller:'GameZone',emoji:'⌨️',color:'#0e7490',description:'Layout ABNT2, keycaps PBT e iluminação personalizável.',freeShipping:false},
 {id:'p12',name:'Bicicleta ergométrica dobrável com monitor',category:'Esporte',price:899,oldPrice:1299,rating:4.6,sold:1900,stock:7,seller:'SportMax',emoji:'🚲',color:'#c2410c',description:'8 níveis de resistência, monitor de calorias e rodas de transporte.',freeShipping:true},
];
export const CATEGORIES: Category[] = ['Todos','Eletrônicos','Casa','Moda','Beleza','Esporte','Games'];
export const COUPONS: Record<string,number> = { BEMVINDO10:0.10, LOJUNA20:0.20 };
export const FREE_SHIPPING_MIN = 199;
export const SHIPPING_FEE = 19.9;

export const brl = (v:number) => v.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
export const discountPct = (p:Product) => p.oldPrice ? Math.round((1-p.price/p.oldPrice)*100) : 0;

export function searchProducts(query:string, category:Category='Todos', sort:'relevancia'|'menor'|'maior'|'avaliacao'='relevancia'): Product[] {
  const q = query.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  let list = PRODUCTS.filter(p => (category==='Todos'||p.category===category) &&
    (!q || `${p.name} ${p.category} ${p.seller}`.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').includes(q)));
  if (sort==='menor') list=[...list].sort((a,b)=>a.price-b.price);
  if (sort==='maior') list=[...list].sort((a,b)=>b.price-a.price);
  if (sort==='avaliacao') list=[...list].sort((a,b)=>b.rating-a.rating);
  if (sort==='relevancia') list=[...list].sort((a,b)=>b.sold-a.sold);
  return list;
}
export function addToCart(cart:CartItem[], productId:string, qty=1): CartItem[] {
  const p = PRODUCTS.find(x=>x.id===productId); if(!p) throw new Error('Produto não encontrado');
  const cur = cart.find(i=>i.productId===productId);
  const next = Math.min(p.stock, (cur?.qty??0)+qty);
  if (next<=0) return cart.filter(i=>i.productId!==productId);
  return cur ? cart.map(i=>i.productId===productId?{...i,qty:next}:i) : [...cart,{productId,qty:next}];
}
export function cartTotals(cart:CartItem[], coupon='') {
  const subtotal = cart.reduce((s,i)=>{const p=PRODUCTS.find(x=>x.id===i.productId);return s+(p?p.price*i.qty:0);},0);
  const rate = COUPONS[coupon.trim().toUpperCase()] ?? 0;
  const discount = +(subtotal*rate).toFixed(2);
  const allFree = cart.length>0 && cart.every(i=>PRODUCTS.find(p=>p.id===i.productId)?.freeShipping);
  const shipping = cart.length===0||allFree||subtotal-discount>=FREE_SHIPPING_MIN ? 0 : SHIPPING_FEE;
  return { subtotal:+subtotal.toFixed(2), discount, shipping, total:+(subtotal-discount+shipping).toFixed(2),
    count: cart.reduce((s,i)=>s+i.qty,0) };
}
export function checkout(cart:CartItem[], method:string, coupon='', now=new Date()): Order {
  if (!cart.length) throw new Error('Carrinho vazio');
  if (!['Pix','Cartão de crédito','Boleto'].includes(method)) throw new Error('Forma de pagamento inválida');
  const t = cartTotals(cart,coupon);
  return { id:'LJ'+now.getTime().toString(36).toUpperCase(), items:cart, ...t, method,
    createdAt:now.toISOString(), status:'confirmado (simulado)' };
}
export function validateAddress(name:string, cep:string, address:string): string[] {
  const e:string[]=[]; if(name.trim().length<3)e.push('Informe o nome completo');
  if(!/^\d{5}-?\d{3}$/.test(cep.trim()))e.push('CEP inválido (ex.: 28890-000)');
  if(address.trim().length<8)e.push('Informe rua, número e bairro'); return e;
}
