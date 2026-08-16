import { ProxyAgent, fetch as undiciFetch } from "undici";

const OWL_PROXY = "http://34F0U1duq790_custom_zone_SG_st__city_sid_65229887_time_0:2633659@change5.owlproxy.com:7778";
const agent = new ProxyAgent(OWL_PROXY);

const NAMES = ["Ari Pratama","Budi Santoso","Siti Rahayu","Raka Wijaya","Dina Lestari","Agus Saputra","Lina Marlina","Joko Widodo","Dewi Anggraini","Bayu Setiawan","Putri Andini","Hendra Gunawan","Wati Suharti","Yudi Pratama","Anita Sari"];

function makeEmail(){
  const full = NAMES[Math.floor(Math.random()*NAMES.length)];
  const local = full.toLowerCase().replace(/\s+/g,'') + Math.floor(1000+Math.random()*90000);
  // no dot
  return {full, local, email: `${local}@fboxmail.com`, fullQa: full+" QA"};
}

for(let i=0;i<5;i++){
  const {full, local, email, fullQa} = makeEmail();
  console.log(`${full} -> ${email}`);
}
