/* Pizza Delivery Demo (Client-side simulation)
   - Simulates registration, login, orders, and admin actions
   - Uses localStorage for persistence and `storage` events for multi-tab sync
   - Simulates Razorpay test checkout (no real payment)
*/

(() => {
  const STORAGE_KEYS = {
    users: 'pd_users',
    inventory: 'pd_inventory',
    orders: 'pd_orders',
    session: 'pd_session',
    activity: 'pd_activity',
    notifs: 'pd_notifs'
  };

  const qs = s => document.querySelector(s);
  const qsa = s => document.querySelectorAll(s);

  const DEFAULT_INVENTORY = {
    base: [
      {id:'thin',name:'Thin Crust',qty:50},
      {id:'thick',name:'Thick Crust',qty:50},
      {id:'cheeseburst',name:'Cheese Burst',qty:30},
      {id:'wholewheat',name:'Whole Wheat',qty:40},
      {id:'glutenfree',name:'Gluten Free',qty:20}
    ],
    sauce: [
      {id:'tomato',name:'Tomato Basil',qty:100},
      {id:'barbecue',name:'Barbecue',qty:80},
      {id:'pesto',name:'Pesto',qty:40},
      {id:'alfredo',name:'Alfredo',qty:30},
      {id:'spicy',name:'Spicy Arrabiata',qty:50}
    ],
    cheese: [
      {id:'mozz',name:'Mozzarella',qty:120},
      {id:'cheddar',name:'Cheddar',qty:60},
      {id:'parmesan',name:'Parmesan',qty:40}
    ],
    veggies: [
      {id:'onion',name:'Onion',qty:200},
      {id:'capsicum',name:'Capsicum',qty:200},
      {id:'tomato',name:'Tomato',qty:200},
      {id:'olives',name:'Olives',qty:100},
      {id:'mushroom',name:'Mushroom',qty:120}
    ],
    meat: [
      {id:'chicken',name:'Chicken',qty:150},
      {id:'pepperoni',name:'Pepperoni',qty:80},
      {id:'bacon',name:'Bacon',qty:60}
    ],
    thresholds: { base:20, sauce:20, cheese:15, veggies:30, meat:20 }
  };

  function load(key){ try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } }
  function save(key,value){ localStorage.setItem(key, JSON.stringify(value)); }

  if (!load(STORAGE_KEYS.inventory)) save(STORAGE_KEYS.inventory, DEFAULT_INVENTORY);
  if (!load(STORAGE_KEYS.users)) {
    save(STORAGE_KEYS.users, [
      {id:'admin@demo',name:'Admin',email:'admin@demo',password:'admin123',role:'admin'},
      {id:'user@demo',name:'Demo User',email:'user@demo',password:'user123',role:'user'}
    ]);
  }
  if (!load(STORAGE_KEYS.orders)) save(STORAGE_KEYS.orders, []);
  if (!load(STORAGE_KEYS.activity)) save(STORAGE_KEYS.activity, []);
  if (!load(STORAGE_KEYS.notifs)) save(STORAGE_KEYS.notifs, []);

  // ---------- UI Elements ----------
  const els = {
    header: qs('header'), // <--- added
    authSection: qs('#auth-section'),
    loginForm: qs('#login-form'),
    registerForm: qs('#register-form'),
    mainSection: qs('#dashboard-section'),
    currentUserSpan: qs('#current-user'),
    logoutBtn: qs('#logout-btn'),

    navPizza: qs('#nav-pizza'),
    navOrders: qs('#nav-orders'),
    navAdmin: qs('#nav-admin'),
    notifList: qs('#notif-list'),
    adminNotifsBox: qs('#admin-notifs'),

    pizzaPanel: qs('#pizza-panel'),
    ordersPanel: qs('#orders-panel'),
    adminPanel: qs('#admin-panel'),
    pizzaList: qs('#pizza-list'),
    builder: {
      base: qs('#builder-base'),
      sauce: qs('#builder-sauce'),
      cheese: qs('#builder-cheese'),
      veggies: qs('#builder-veggies'),
      meats: qs('#builder-meats'),
      qty: qs('#builder-qty'),
      preview: qs('#preview-area'),
      previewBtn: qs('#preview-btn'),
      checkoutBtn: qs('#checkout-btn')
    },
    inventoryTable: qs('#inventory-table'),
    adminOrdersDiv: qs('#admin-orders'),
    ordersList: qs('#orders-list'),
    activityLog: qs('#activity-log')
  };

  // ---------- Activity ----------
  function addActivity(text){
    const a = load(STORAGE_KEYS.activity) || [];
    a.unshift({t:Date.now(),text});
    save(STORAGE_KEYS.activity,a.slice(0,200));
    renderActivity();
  }

  function renderActivity(){
    const a = load(STORAGE_KEYS.activity) || [];
    els.activityLog.innerHTML = a.map(it=>`<div><small>${new Date(it.t).toLocaleString()}</small> ${it.text}</div>`).join('');
  }

  // ---------- Authentication ----------
  qs('#reg-btn').addEventListener('click',()=>{
    const name = qs('#reg-name').value.trim();
    const email = qs('#reg-email').value.trim().toLowerCase();
    const password = qs('#reg-password').value;
    const role = qs('#reg-role').value;

    if(!name||!email||!password){alert('Fill all');return;}
    const users = load(STORAGE_KEYS.users);
    if(users.find(u=>u.email===email)){alert('User exists');return;}
    const newUser = {id:email,name,email,password,role};
    users.push(newUser);
    save(STORAGE_KEYS.users,users);
    alert('Registration successful! You can now login.');
    showLogin();
    addActivity(`User registered: ${email}`);
  });

  qs('#login-btn').addEventListener('click',()=>{
    const email = qs('#login-email').value.trim().toLowerCase();
    const password = qs('#login-password').value;
    const users = load(STORAGE_KEYS.users);
    const u = users.find(x=>x.email===email && x.password===password);
    if(!u){alert('Invalid credentials');return;}
    setSession(u);
    addActivity(`User logged in: ${email}`);
    renderUIForUser(u);
  });

  qs('#logout-btn').addEventListener('click',()=>{
    clearSession();
    addActivity('User logged out');
  });

  function showRegister(){
    els.loginForm.classList.add('hidden');
    els.registerForm.classList.remove('hidden');
  }

  function showLogin(){
    els.loginForm.classList.remove('hidden');
    els.registerForm.classList.add('hidden');
  }

  qs('#show-register').addEventListener('click', showRegister);
  qs('#show-login').addEventListener('click', showLogin);

  function setSession(user){
    save(STORAGE_KEYS.session,{email:user.email,role:user.role,name:user.name});
    renderHeader();
    renderMain();
  }

  function clearSession(){
    localStorage.removeItem(STORAGE_KEYS.session);
    renderHeader();
    renderMain();
  }

  function getSession(){ return load(STORAGE_KEYS.session); }

  function renderHeader(){
    const s = getSession();
    if(s){
      els.currentUserSpan.textContent = `${s.name} (${s.role})`;
      els.logoutBtn.classList.remove('hidden');
    } else {
      els.currentUserSpan.textContent='';
      els.logoutBtn.classList.add('hidden');
    }
  }

  // ---------- Pizza Menu ----------
  function getInventory(){ return load(STORAGE_KEYS.inventory); }

  function renderPizzaMenu(){
    const varieties=[
      {name:'Margherita',desc:'Classic cheese & tomato',price:150,img:'https://cdn.pixabay.com/photo/2017/12/09/08/18/pizza-3007395_1280.jpg'},
      {name:'Farmhouse',desc:'Loaded with veggies & cheese',price:230,img:'https://cdn.pixabay.com/photo/2020/02/10/14/21/pizza-4832849_1280.jpg'},
      {name:'Pepperoni Delight',desc:'Pepperoni & mozzarella cheese',price:300,img:'https://cdn.pixabay.com/photo/2016/02/19/11/19/pizza-1209748_1280.jpg'},
      {name:'BBQ Chicken',desc:'Barbecue sauce & grilled chicken',price:320,img:'https://cdn.pixabay.com/photo/2020/02/11/17/16/pizza-4837748_1280.jpg'},
      {name:'Veggie Supreme',desc:'Packed with fresh vegetables',price:260,img:'https://cdn.pixabay.com/photo/2020/08/10/11/36/pizza-5471539_1280.jpg'}
    ];
    els.pizzaList.innerHTML=varieties.map(v=>`
      <div class="pizza-card">
        <img src="${v.img}" alt="${v.name}">
        <h4>${v.name}</h4>
        <p>${v.desc}</p>
        <div class="price">₹${v.price}</div>
      </div>`).join('');

    const inv=getInventory();
    fillSelect(els.builder.base,inv.base);
    fillSelect(els.builder.sauce,inv.sauce);
    fillSelect(els.builder.cheese,inv.cheese);
    fillMulti(els.builder.veggies,inv.veggies);
    fillMulti(els.builder.meats,inv.meat);
  }

  function fillSelect(el,arr){el.innerHTML=arr.map(it=>`<option value="${it.id}">${it.name} (${it.qty})</option>`).join('');}
  function fillMulti(container,arr){container.innerHTML=arr.map(it=>`<label><input type="checkbox" value="${it.id}" data-name="${it.name}"/> ${it.name} (${it.qty})</label>`).join('');}

  function computePrice(sel,qty=1){
    const basePrice={thin:120,thick:140,cheeseburst:200,wholewheat:130,glutenfree:170};
    const cheesePrice={mozz:40,cheddar:35,parmesan:45};
    const veggiePrice=15,meatPrice=60,saucePrice=20;
    let price=(basePrice[sel.base]||0)+cheesePrice[sel.cheese]||0;
    price+=saucePrice+sel.veggies.length*veggiePrice+sel.meats.length*meatPrice;
    return price*qty;
  }

  function gatherSelection(){
    const base=els.builder.base.value,sauce=els.builder.sauce.value,cheese=els.builder.cheese.value;
    const veg=[...els.builder.veggies.querySelectorAll('input:checked')],meat=[...els.builder.meats.querySelectorAll('input:checked')];
    const qty=parseInt(els.builder.qty.value)||1;
    const inv=getInventory();
    return {base,sauce,cheese,
      baseName:inv.base.find(b=>b.id===base)?.name,
      sauceName:inv.sauce.find(s=>s.id===sauce)?.name,
      cheeseName:inv.cheese.find(c=>c.id===cheese)?.name,
      veggies:veg.map(v=>v.value),
      veggiesNames:veg.map(v=>v.dataset.name),
      meats:meat.map(m=>m.value),
      meatsNames:meat.map(m=>m.dataset.name),
      qty};
  }

  els.builder.previewBtn.addEventListener('click',()=>{
    const s=gatherSelection();
    const p=computePrice(s,s.qty);
    els.builder.preview.innerHTML=`<b>Preview</b><div>${s.baseName}, ${s.sauceName}, ${s.cheeseName}</div><div>Veggies: ${s.veggiesNames.join(', ')||'None'}</div><div>Meats: ${s.meatsNames.join(', ')||'None'}</div><div>Qty: ${s.qty}</div><b>Total ₹${p}</b>`;
  });

  els.builder.checkoutBtn.addEventListener('click',()=>{
    const session=getSession();
    if(!session){alert('Login first');return;}
    const s=gatherSelection();
    const price=computePrice(s,s.qty);
    if(!confirm(`Simulate payment of ₹${price}?`))return;
    placeOrder(session.email,s,price);
    alert('Order placed successfully!');
  });

  function placeOrder(userEmail,sel,amount){
    const inv=getInventory();
    const reduce=(cat,id,q)=>{const it=inv[cat].find(x=>x.id===id);if(it)it.qty=Math.max(0,it.qty-q);};
    reduce('base',sel.base,sel.qty);reduce('sauce',sel.sauce,sel.qty);reduce('cheese',sel.cheese,sel.qty);
    sel.veggies.forEach(v=>reduce('veggies',v,sel.qty));sel.meats.forEach(m=>reduce('meat',m,sel.qty));
    save(STORAGE_KEYS.inventory,inv);

    const orders=load(STORAGE_KEYS.orders)||[];
    const order={id:'ORD'+Date.now(),user:userEmail,selection:sel,amount,qty:sel.qty,status:'Order Received',createdAt:Date.now()};
    orders.unshift(order);save(STORAGE_KEYS.orders,orders);
    addActivity(`Order placed ${order.id} ₹${amount}`);
    localStorage.setItem('pd_trigger',Date.now());
    renderAllPanels();
  }

  function renderOrdersForUser(email){
    const orders=load(STORAGE_KEYS.orders)||[];
    const my=orders.filter(o=>o.user===email);
    els.ordersList.innerHTML=my.length?my.map(o=>`<div><b>${o.id}</b> ₹${o.amount} (${o.status})</div>`).join(''):'<small>No orders</small>';
  }

  function renderAdminOrders(){
    const orders=load(STORAGE_KEYS.orders)||[];
    els.adminOrdersDiv.innerHTML=orders.length?orders.map(o=>`
      <div><b>${o.id}</b> - ${o.user} ₹${o.amount}
      <select data-id="${o.id}">
        <option ${o.status==='Order Received'?'selected':''}>Order Received</option>
        <option ${o.status==='In Kitchen'?'selected':''}>In Kitchen</option>
        <option ${o.status==='Delivered'?'selected':''}>Delivered</option>
      </select></div>`).join(''):'<small>No orders</small>';
    qsa('[data-id]').forEach(sel=>{
      sel.addEventListener('change',e=>{
        const id=e.target.dataset.id;
        const orders=load(STORAGE_KEYS.orders);
        const o=orders.find(x=>x.id===id);
        if(o)o.status=e.target.value;
        save(STORAGE_KEYS.orders,orders);
        addActivity(`Admin updated ${id} -> ${o.status}`);
        renderAllPanels();
      });
    });
  }

  function renderInventory(){
    const inv=getInventory();
    let html='<table><tr><th>Category</th><th>Item</th><th>Qty</th></tr>';
    ['base','sauce','cheese','veggies','meat'].forEach(cat=>{
      inv[cat].forEach(i=>html+=`<tr><td>${cat}</td><td>${i.name}</td><td>${i.qty}</td></tr>`);
    });
    html+='</table>';
    els.inventoryTable.innerHTML=html;
  }

  function renderAllPanels(){
    renderPizzaMenu();
    renderInventory();
    renderActivity();
    const s=getSession();
    if(s){
      renderOrdersForUser(s.email);
      renderAdminOrders();
    }
  }

  els.navPizza.addEventListener('click',()=>showPanel('pizza'));
  els.navOrders.addEventListener('click',()=>showPanel('orders'));
  els.navAdmin.addEventListener('click',()=>showPanel('admin'));

  function showPanel(n){
    els.pizzaPanel.classList.toggle('hidden',n!=='pizza');
    els.ordersPanel.classList.toggle('hidden',n!=='orders');
    els.adminPanel.classList.toggle('hidden',n!=='admin');
  }

  // Hide/Show Header dynamically
  function toggleHeader(show){
    if(show) els.header.style.display = 'flex';
    else els.header.style.display = 'none';
  }

  function renderUIForUser(session){
    els.authSection.classList.add('hidden');
    els.mainSection.classList.remove('hidden');
    toggleHeader(true); // show header after login
    renderHeader();
    session.role==='admin'?els.navAdmin.classList.remove('hidden'):els.navAdmin.classList.add('hidden');
    showPanel('pizza');
    renderAllPanels();
  }

  function renderMain(){
    const s=getSession();
    if(!s){
      els.authSection.classList.remove('hidden');
      els.mainSection.classList.add('hidden');
      toggleHeader(false); // hide header on login/register
      showLogin();
      renderActivity();
    }else renderUIForUser(s);
  }

  window.addEventListener('storage',()=>renderAllPanels());
  renderMain();

  window.pdDebug={reset:()=>{
    if(confirm('Reset all data?')){
      save(STORAGE_KEYS.inventory,DEFAULT_INVENTORY);
      save(STORAGE_KEYS.orders,[]);
      save(STORAGE_KEYS.activity,[]);
      renderAllPanels();
    }
  }};
})();
