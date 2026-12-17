import React, { useMemo, useState } from 'react';
import { SafeAreaView, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { CATEGORIES, Category, Order, Product, addToCart, brl, cartTotals, checkout, discountPct, searchProducts, validateAddress, CartItem } from './src/domain';

type Tab='inicio'|'carrinho'|'pedidos'|'conta';
export default function App(){
 const [tab,setTab]=useState<Tab>('inicio'); const [query,setQuery]=useState('');
 const [cat,setCat]=useState<Category>('Todos'); const [sort,setSort]=useState<'relevancia'|'menor'|'maior'|'avaliacao'>('relevancia');
 const [cart,setCart]=useState<CartItem[]>([]); const [detail,setDetail]=useState<Product|null>(null);
 const [coupon,setCoupon]=useState(''); const [method,setMethod]=useState('Pix');
 const [name,setName]=useState(''); const [cep,setCep]=useState(''); const [address,setAddress]=useState('');
 const [orders,setOrders]=useState<Order[]>([]); const [msg,setMsg]=useState('');
 const list=useMemo(()=>searchProducts(query,cat,sort),[query,cat,sort]);
 const totals=cartTotals(cart,coupon);
 const add=(id:string)=>{setCart(c=>addToCart(c,id));setMsg('Adicionado ao carrinho ✓');};
 const buy=()=>{const errs=validateAddress(name,cep,address); if(errs.length){setMsg(errs.join(' • '));return;}
   try{const o=checkout(cart,method,coupon);setOrders([o,...orders]);setCart([]);setCoupon('');setTab('pedidos');setMsg(`Pedido ${o.id} confirmado (simulado) 🎉`);}catch(e:any){setMsg(e.message);}};
 return <SafeAreaView style={s.root}><StatusBar style="light"/>
  <View style={s.header}><Text style={s.logo}>🛍️ Lojuna</Text><Text style={s.sub}>Marketplace original • compra simulada, sem dinheiro real</Text>
   <TextInput style={s.search} placeholder="Buscar produtos, lojas e categorias…" value={query} onChangeText={setQuery} placeholderTextColor="#64748b"/></View>
  {!!msg&&<TouchableOpacity onPress={()=>setMsg('')}><Text style={s.msg}>{msg}</Text></TouchableOpacity>}
  <ScrollView contentContainerStyle={s.body}>
  {tab==='inicio'&&!detail&&<>
    <View style={s.banner}><Text style={s.bannerT}>🔥 Ofertas do dia</Text><Text style={s.bannerS}>Cupom BEMVINDO10 = 10% OFF • Frete grátis acima de R$ 199</Text></View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>{CATEGORIES.map(c=>
      <TouchableOpacity key={c} style={[s.chip,cat===c&&s.chipOn]} onPress={()=>setCat(c)}><Text style={cat===c?s.chipTOn:s.chipT}>{c}</Text></TouchableOpacity>)}</ScrollView>
    <View style={s.row}>{([['relevancia','Mais vendidos'],['menor','Menor preço'],['maior','Maior preço'],['avaliacao','Melhor avaliação']] as const).map(([k,l])=>
      <TouchableOpacity key={k} onPress={()=>setSort(k)}><Text style={[s.sort,sort===k&&s.sortOn]}>{l}</Text></TouchableOpacity>)}</View>
    <Text style={s.count}>{list.length} produto(s)</Text>
    <View style={s.grid}>{list.map(p=><View key={p.id} style={s.card}>
      <TouchableOpacity onPress={()=>setDetail(p)}><View style={[s.thumb,{backgroundColor:p.color}]}><Text style={s.emoji}>{p.emoji}</Text>
        {discountPct(p)>0&&<Text style={s.off}>-{discountPct(p)}%</Text>}</View>
      <Text style={s.pname} numberOfLines={2}>{p.name}</Text></TouchableOpacity>
      {!!p.oldPrice&&<Text style={s.old}>{brl(p.oldPrice)}</Text>}<Text style={s.price}>{brl(p.price)}</Text>
      <Text style={s.meta}>⭐ {p.rating} • {p.sold.toLocaleString('pt-BR')} vendidos</Text>
      <Text style={s.meta}>{p.freeShipping?'🚚 Frete grátis':'🚚 Frete calculado'} • {p.seller}</Text>
      <TouchableOpacity style={s.btn} onPress={()=>add(p.id)}><Text style={s.btnT}>Adicionar</Text></TouchableOpacity></View>)}</View>
    {list.length===0&&<Text style={s.empty}>Nenhum produto encontrado. Tente outra busca.</Text>}</>}
  {detail&&<><TouchableOpacity onPress={()=>setDetail(null)}><Text style={s.back}>‹ Voltar</Text></TouchableOpacity>
    <View style={[s.bigThumb,{backgroundColor:detail.color}]}><Text style={{fontSize:110}}>{detail.emoji}</Text></View>
    <Text style={s.title}>{detail.name}</Text><Text style={s.meta}>⭐ {detail.rating} • {detail.sold.toLocaleString('pt-BR')} vendidos • Estoque: {detail.stock}</Text>
    {!!detail.oldPrice&&<Text style={s.old}>{brl(detail.oldPrice)}</Text>}<Text style={s.bigPrice}>{brl(detail.price)}</Text>
    <Text style={s.desc}>{detail.description}</Text><Text style={s.meta}>Loja: {detail.seller} • {detail.freeShipping?'Frete grátis':'Frete calculado no carrinho'}</Text>
    <TouchableOpacity style={s.btn} onPress={()=>add(detail.id)}><Text style={s.btnT}>Adicionar ao carrinho</Text></TouchableOpacity>
    <TouchableOpacity style={[s.btn,s.btn2]} onPress={()=>{add(detail.id);setDetail(null);setTab('carrinho');}}><Text style={s.btnT}>Comprar agora</Text></TouchableOpacity></>}
  {tab==='carrinho'&&!detail&&<><Text style={s.title}>🛒 Carrinho ({totals.count})</Text>
    {cart.length===0?<Text style={s.empty}>Seu carrinho está vazio.</Text>:<>
    {cart.map(i=>{const p=searchProducts('').find(x=>x.id===i.productId)!;return <View key={i.productId} style={s.line}>
      <Text style={{fontSize:30}}>{p.emoji}</Text><View style={{flex:1}}><Text style={s.pname}>{p.name}</Text><Text style={s.price}>{brl(p.price*i.qty)}</Text></View>
      <TouchableOpacity onPress={()=>setCart(c=>addToCart(c,i.productId,-1))}><Text style={s.qty}>−</Text></TouchableOpacity>
      <Text style={s.qtyN}>{i.qty}</Text>
      <TouchableOpacity onPress={()=>setCart(c=>addToCart(c,i.productId,1))}><Text style={s.qty}>+</Text></TouchableOpacity></View>;})}
    <TextInput style={s.input} placeholder="Cupom (tente BEMVINDO10)" value={coupon} onChangeText={setCoupon} autoCapitalize="characters"/>
    <Text style={s.total}>Subtotal: {brl(totals.subtotal)}{totals.discount>0?`\nDesconto: −${brl(totals.discount)}`:''}{`\nFrete: ${totals.shipping===0?'GRÁTIS':brl(totals.shipping)}\nTotal: ${brl(totals.total)}`}</Text>
    <Text style={s.label}>Entrega</Text>
    <TextInput style={s.input} placeholder="Nome completo" value={name} onChangeText={setName}/>
    <TextInput style={s.input} placeholder="CEP (28890-000)" value={cep} onChangeText={setCep} keyboardType="numeric"/>
    <TextInput style={s.input} placeholder="Rua, número, bairro, cidade/UF" value={address} onChangeText={setAddress}/>
    <Text style={s.label}>Pagamento (simulado)</Text>
    <View style={s.row}>{['Pix','Cartão de crédito','Boleto'].map(m=>
      <TouchableOpacity key={m} style={[s.chip,method===m&&s.chipOn]} onPress={()=>setMethod(m)}><Text style={method===m?s.chipTOn:s.chipT}>{m}</Text></TouchableOpacity>)}</View>
    <TouchableOpacity style={s.btn} onPress={buy}><Text style={s.btnT}>Finalizar compra • {brl(totals.total)}</Text></TouchableOpacity></>}</>}
  {tab==='pedidos'&&<><Text style={s.title}>📦 Meus pedidos</Text>
    {orders.length===0?<Text style={s.empty}>Nenhum pedido ainda.</Text>:orders.map(o=><View key={o.id} style={s.order}>
      <Text style={s.pname}>Pedido {o.id} — {o.status}</Text>
      <Text style={s.meta}>{new Date(o.createdAt).toLocaleString('pt-BR')} • {o.method} • {o.items.reduce((a,i)=>a+i.qty,0)} item(ns)</Text>
      <Text style={s.price}>{brl(o.total)}</Text></View>)}</>}
  {tab==='conta'&&<><Text style={s.title}>👤 Minha conta</Text>
    <Text style={s.desc}>Lojuna é um marketplace original de demonstração, criado para portfólio. Nenhuma compra, pagamento ou entrega real acontece aqui.</Text>
    <Text style={s.desc}>• Catálogo, busca e filtros{'\n'}• Carrinho com cupons e frete{'\n'}• Checkout simulado (Pix, cartão, boleto){'\n'}• Android, iOS e web com Expo</Text></>}
  </ScrollView>
  <View style={s.tabs}>{([['inicio','🏠 Início'],['carrinho',`🛒 Carrinho${totals.count?` (${totals.count})`:''}`],['pedidos','📦 Pedidos'],['conta','👤 Conta']] as [Tab,string][]).map(([k,l])=>
    <TouchableOpacity key={k} style={s.tab} onPress={()=>{setTab(k);setDetail(null);}}><Text style={[s.tabT,tab===k&&s.tabOn]}>{l}</Text></TouchableOpacity>)}</View>
 </SafeAreaView>;
}
const s=StyleSheet.create({
 root:{flex:1,backgroundColor:'#f1f5f9'},header:{backgroundColor:'#0f766e',padding:16,paddingTop:28},
 logo:{color:'#fff',fontSize:26,fontWeight:'800'},sub:{color:'#ccfbf1',fontSize:12,marginVertical:4},
 search:{backgroundColor:'#fff',borderRadius:10,padding:12,marginTop:8,fontSize:16},
 msg:{backgroundColor:'#fef9c3',color:'#854d0e',padding:10,textAlign:'center',fontWeight:'600'},
 body:{padding:14,paddingBottom:30},banner:{backgroundColor:'#7c3aed',borderRadius:14,padding:16,marginBottom:12},
 bannerT:{color:'#fff',fontSize:20,fontWeight:'800'},bannerS:{color:'#ede9fe',marginTop:4},
 chip:{backgroundColor:'#fff',borderRadius:999,paddingHorizontal:14,paddingVertical:8,marginRight:8,marginBottom:8,borderWidth:1,borderColor:'#cbd5e1'},
 chipOn:{backgroundColor:'#0f766e',borderColor:'#0f766e'},chipT:{color:'#334155',fontWeight:'600'},chipTOn:{color:'#fff',fontWeight:'700'},
 row:{flexDirection:'row',flexWrap:'wrap',gap:14,marginVertical:6},sort:{color:'#64748b',fontWeight:'600'},sortOn:{color:'#0f766e',textDecorationLine:'underline'},
 count:{color:'#64748b',marginVertical:6},grid:{flexDirection:'row',flexWrap:'wrap',gap:12},
 card:{backgroundColor:'#fff',borderRadius:14,padding:10,width:'47%',flexGrow:1},
 thumb:{height:110,borderRadius:10,alignItems:'center',justifyContent:'center'},emoji:{fontSize:56},
 off:{position:'absolute',top:6,right:6,backgroundColor:'#dc2626',color:'#fff',fontWeight:'800',borderRadius:6,paddingHorizontal:6,paddingVertical:2,overflow:'hidden'},
 pname:{fontWeight:'700',color:'#0f172a',marginTop:8},old:{color:'#94a3b8',textDecorationLine:'line-through',marginTop:4},
 price:{color:'#0f766e',fontSize:18,fontWeight:'800'},meta:{color:'#64748b',fontSize:12,marginTop:2},
 btn:{backgroundColor:'#0f766e',borderRadius:10,padding:13,alignItems:'center',marginTop:12},
 btn2:{backgroundColor:'#7c3aed'},btnT:{color:'#fff',fontWeight:'800',fontSize:16},
 empty:{textAlign:'center',color:'#64748b',marginTop:40,fontSize:16},back:{color:'#0f766e',fontWeight:'800',fontSize:17,marginBottom:10},
 bigThumb:{height:240,borderRadius:16,alignItems:'center',justifyContent:'center'},
 title:{fontSize:23,fontWeight:'800',color:'#0f172a',marginVertical:10},bigPrice:{color:'#0f766e',fontSize:30,fontWeight:'900'},
 desc:{color:'#334155',fontSize:16,lineHeight:23,marginVertical:10},
 line:{backgroundColor:'#fff',borderRadius:12,padding:12,flexDirection:'row',alignItems:'center',gap:10,marginBottom:10},
 qty:{fontSize:26,fontWeight:'800',color:'#0f766e',paddingHorizontal:8},qtyN:{fontSize:17,fontWeight:'800'},
 input:{backgroundColor:'#fff',borderRadius:10,padding:13,marginTop:10,fontSize:16,borderWidth:1,borderColor:'#cbd5e1'},
 total:{backgroundColor:'#fff',borderRadius:12,padding:14,marginTop:12,fontSize:16,lineHeight:24,color:'#0f172a'},
 label:{fontWeight:'800',color:'#0f172a',marginTop:16,fontSize:16},
 order:{backgroundColor:'#fff',borderRadius:12,padding:14,marginBottom:10},
 tabs:{flexDirection:'row',backgroundColor:'#fff',borderTopWidth:1,borderTopColor:'#e2e8f0',paddingVertical:10},
 tab:{flex:1,alignItems:'center'},tabT:{color:'#64748b',fontWeight:'700',fontSize:13},tabOn:{color:'#0f766e'},
});
