(()=>{
  let stockRequest;
  let liveSnapshot;
  async function liveStock() {
    if (location.origin!=='https://corviane.eu') return null;
    if (liveSnapshot && Date.now()-liveSnapshot.at<45000) return liveSnapshot.data;
    stockRequest ??= (async()=>{
      const response=await fetch('https://corviane-commandes-production.vercel.app/api/stock-griffati',{
        signal:AbortSignal.timeout(9000)
      });
      if(!response.ok) throw Error('Stock Griffati indisponible');
      const data=await response.json();
      if(!data.quantities||!Number.isFinite(Date.parse(data.checkedAt))) throw Error('Stock Griffati invalide');
      liveSnapshot={data,at:Date.now()};
      return data;
    })().finally(()=>{stockRequest=undefined;});
    return stockRequest;
  }
  window.corvianeGriffatiStock=liveStock;
})();
