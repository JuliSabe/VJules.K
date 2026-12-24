export const studies=[
  {
    id:'exilio',title:'Exilio',seed:122,key:'K',bloom:.21,
    identity:['Escultura','Retrato','Dispersión','Mármol',.8,2],
    forms:['Perfil','Fractura','Éxodo'],accents:['Piedra','Viento','Metal'],
    looks:['Obsidiana','mono','Fundición','Ascenso','fuego'],
    note:'Un retrato de mármol pierde su superficie. El grave desprende las esquirlas y la pausa las devuelve a su lugar.',
    labels:['Erosión','Viento'],cut:.54,force:.57,
    shots:[[-.19,.03,4.4,36,0,-.19,0],[.14,-.14,3.9,37,0,-.12,.17],
      [-.33,.09,3.36,36,-.14,.02,-.15]],
    voice:{bass:1.12,mid:.54,treble:.4}
  },
  {
    id:'esclusa',title:'La esclusa',seed:53,key:'L',bloom:.18,
    identity:['Umbral','Dique','Apertura','Hormigón',.52,2],
    forms:['Umbral','Penumbra','Sol abierto'],accents:['Agua','Eclipse','Bruma'],
    looks:['Vigilia','indigo','Contraluz','Amanecer','ocre'],
    note:'Un caminante frente al dique. La energía acumulada abre las hojas de piedra y deja entrar el contraluz.',
    labels:['Apertura','Bruma encendida'],cut:.58,force:.69,voice:{bass:.4,mid:.5,treble:.2}
  },
  {
    id:'medula',title:'Médula',seed:310,key:'M',bloom:.12,
    identity:['Bioma','Corriente','Advección','Pigmento',.36,3],
    forms:['Estuario','Doble flujo','Torbellino'],accents:['Espuma','Tinta','Veta'],
    looks:['Petróleo','oceano','Jade','Mercurio','nacar'],
    note:'Vetas de oro, petróleo y espuma. La corriente retiene la huella de los graves mientras los medios inyectan pigmento.',
    labels:['Veta','Remolino'],cut:.52,force:.73,voice:{bass:1.38,mid:1.12,treble:.23}
  },
  {
    id:'fase',title:'Contrafase',seed:16,key:'N',bloom:.02,optical:true,
    identity:['Estampa','Trama','Desfase','Tinta',.65,1],
    forms:['Registro','Cruce','Fuga'],accents:['Reserva','Pliegue','Línea'],
    looks:['Grafito','mono','Cobalto','Pulso','synthwave'],
    note:'Dos planchas de tinta y una reserva naranja. La música altera el registro entre las líneas y desplaza los pliegues.',
    labels:['Trama','Desfase'],cut:.31,force:.59,voice:{bass:.48,mid:.94,treble:.7}
  },
  {
    id:'calado',title:'Calado',slot:4,seed:87,key:'5',bloom:.04,optical:true,
    identity:['Estampa','Relieve','Excavación','Papel',.56,1],
    forms:['Garganta','Archipiélago','Confluencia'],accents:['Sombra','Cobre','Fibra'],
    looks:['Pizarra','indigo','Terracota','Duna','ocre'],
    note:'Capas de papel recortado. El grave abre la garganta, los contratiempos separan las islas y las frases desplazan la luz.',
    labels:['Estratos','Deriva'],cut:.53,force:.62,voice:{bass:.9,mid:.68,treble:.4}
  }
].map(w=>({
  study:true,name:w.title,description:w.note,budget:{},layers:[],
  shots:[0,1,2].map(()=>[0,0,4,38,0,0,0]),
  palette:'mineral',variants:['mineral',w.looks[1],w.looks[4],'hielo'],
  effects:w.optical?['feedback']:['feedback','zoomBlur'],
  transitions:w.id==='exilio'?['shatter','strata']:['tide','strata'],
  colors:['#081229','#167c83','#ffb22c','#f9eed9'],...w
}));

export const moods=['Automático','Original','Hipnótico','Psicodélico','Underground',
  'Cinematográfico','Industrial','Futurista','Atmosférico','Melódico','Minimalista','Eufórico'];
