(()=>{
 const gate=document.querySelector("#gate"),button=document.querySelector("#enter"),status=document.querySelector("#entrance-status");
 let requested=false,open;
 const add=(parent,tag,text)=>{const node=document.createElement(tag);if(text)node.textContent=text;parent.append(node);return node};

 button.onclick=()=>{
  if(requested)return;
  requested=true;
  if(open)open();else status.textContent="Preparing the showroom…";
 };

 window.TribeEntrance={
  ready(enter){
   if(open)return;
   document.body.classList.add("store-ready");
   open=enter;
   if(requested)open();
  },
  fallback(data=window.TRIBE_DATA){
   open=()=>{
    const catalog=document.querySelector("#catalog"),items=document.querySelector("#catalog-items");
    if(!catalog.hidden)return;
    const settings=data?.settings||{},products=data?.products||[],currency=settings.currency||"$";
    const phone=String(settings.whatsapp||window.TRIBE?.whatsapp||"").replace(/\D/g,"");
    if(!products.length)document.querySelector("#catalog-status").textContent="The collection couldn’t be loaded. Please refresh to try again.";
    for(const product of products){
     const card=add(items,"article"),name=product.name||"Untitled";
     card.className="catalog-card";
     const image=product.image||product.gallery?.[0];
     if(image){const photo=add(card,"img");photo.src=image;photo.alt=name;photo.loading="lazy";photo.onerror=()=>photo.remove()}
     add(card,"h3",name);
     add(card,"p",currency+(currency.length>1?" ":"")+(Number(product.price)||0).toLocaleString("en",{maximumFractionDigits:2}));
     if(product.sizes?.length)add(card,"p","Sizes: "+product.sizes.join(", "));
     if(product.desc)add(card,"p",product.desc);
     if(phone){
      const contact=add(card,"a","Ask about this item on WhatsApp");
      contact.href="https://wa.me/"+phone+"?text="+encodeURIComponent("Hi Tribe, I’m interested in "+name+".");
      contact.target="_blank";contact.rel="noopener";
     }
    }
    document.body.classList.remove("pre","store-ready");
    document.body.classList.add("catalog-mode");
    gate.remove();catalog.hidden=false;
    document.querySelector("#catalog-title").focus();
   };
   if(requested)open();
  }
 };
})();
