import * as T from 'three'

export function review({box,add,cyl,curve,rod,pi,cream}){
  const steel='#48565b',casework='#a19e83',ink='#1f242b',red='#f23a12'
  box(0,.514,-.5,1,.03,1,steel)
  box(0,-.517,-.5,1,.04,1,ink)
  box(0,-.21,-.96,1,.59,.04,steel)
  box(0,.09,-1.26,2.6,1.8,.012,ink,'glass')
  for(const s of [-1,1]){
    box(s*.518,0,-.5,.04,1,1,steel)
    box(s*.46,.27,-.94,.093,.45,.04,steel)
    for(let i=0;i<3;i++){
      const z=-.159-i*.29
      box(s*.486,0,z,.026,.98,.28,'#687374','',.009)
      for(let j=0;j<8;j++)box(s*.47,.223+j*.017,z,.016,.007,.19,ink)
      for(let j=0;j<3;j++)cyl(s*.445,.393,-.12-j*.22,.019,.2,steel,'metal')
    }
    for(let j=0;j<3;j++)rod([s*(.343+j*.04),.457,-.01],[s*(.343+j*.04),.457,-.974],.017,steel,'metal')
    for(let i=0;i<7;i++)box(s*.416,-.475,-.12-i*.13,.148,.02,.115,steel)
  }
  for(let j=-1;j<=1;j++)box(j*.309,.275,-.922,.016,.43,.024,ink)
  for(let i=0;i<7;i++){
    const g=new T.BoxGeometry(.844,.009,.065).rotateX(-.33)
    add(g,0,.169+i*.054,-.902,steel)
  }
  box(0,.071,-.919,.978,.026,.105,steel)
  // A half-open records drawer and a pair of sliding steel pedestals.
  box(0,-.175,-.48,.885,.042,.523,casework,'',.007)
  box(0,-.192,-.479,.891,.016,.526,ink)
  for(const s of [-1,1]){
    box(s*.313,-.345,-.513,.218,.302,.43,steel)
    for(let i=0;i<3;i++){
      const z=s===1&&i===0?-.169:-.293
      box(s*.313,-.254-.095*i,z,.202,.089,.024,casework,'',.006)
      box(s*.313,-.243-.095*i,z+.017,.067,.011,.024,ink)
      if(z>-.2){
        box(.313,-.29,-.227,.198,.012,.139,steel)
        for(let k=0;k<7;k++)box(.313,-.244,-.195-.012*k,.165,.077,.008,cream,'paper')
      }
    }
  }
  // Curved green CRT, bezel, speaker grille, coiled lead and stepped keycaps.
  box(-.056,-.13,-.53,.324,.048,.259,ink,'',.008)
  box(-.056,.001,-.535,.349,.244,.279,casework,'',.023)
  box(-.056,.002,-.394,.304,.2,.036,ink,'',.018)
  box(-.056,.002,-.374,.268,.167,.029,'#1ab375','screen',.014)
  box(-.054,-.145,-.292,.339,.019,.099,ink,'',.006)
  for(let i=0;i<4;i++)for(let j=0;j<15;j++){
    if(i===0&&j>=5&&j<=9)continue
    box(-.20+.021*j,-.132+.003*i,-.258-.022*i,.017,.013,.018,j===14?red:casework,'',.003)
  }
  box(-.054,-.132,-.258,.097,.012,.018,cream,'',.003)
  curve([[-.207,-.126,-.305],[-.266,-.144,-.38],[-.25,-.112,-.51],[-.208,-.05,-.536]],.006,ink)
  box(.256,-.015,-.524,.188,.279,.213,steel,'',.009)
  for(let i=0;i<8;i++)box(.255,-.119+.01*i,-.412,.133,.004,.014,ink)
  for(const s of [-1,1]){
    const x=.255+.044*s
    rod([x,.067,-.409],[x,.067,-.391],.041,ink)
    add(new T.TorusGeometry(.036,.004,8,28),x,.067,-.39,casework)
    for(let i=0;i<3;i++){
      const a=i*pi*2/3
      rod([x,.067,-.387],[x+.033*Math.cos(a),.067+.033*Math.sin(a),-.387],.004,casework)
    }
    rod([x,-.017,-.418],[x,-.017,-.399],.015,casework)
  }
  cyl(.26,.135,-.44,.062,.028,ink)
  cyl(.26,.182,-.44,.043,.075,red,'beacon',.037)
  add(new T.SphereGeometry(.037,18,12).scale(1,.55,1),.26,.219,-.44,red,'beacon')
  for(let i=0;i<10;i++)box(-.337+.007*Math.sin(i),-.151+i*.004,-.356,.148,.003,.212,i===3?'#d38849':cream,'paper')
  for(let i=0;i<6;i++)box(-.409+.028*i,-.024,-.623,.025,.258-.006*i,.179,i%2?steel:ink)
  box(-.19,.474,-.43,.349,.038,.146,ink)
  for(let i=0;i<3;i++)box(-.19,.448,-.48+i*.045,.317,.02,.023,'#a9caca')
}

export function workshop({box,add,cyl,curve,rod,pi,wood,walnut,cream,brass}){
  const blue='#21516a',stone='#dfbd85',iron='#353739'
  for(let i=0;i<11;i++){
    box(-.456+i*.091,-.509,-.5,.09,.024,1,wood,'wood')
    box(-.456+i*.091,.505,-.5,.09,.022,1,stone,'wood')
  }
  for(const s of [-1,1]){
    box(s*.514,0,-.5,.03,1,1,stone,'plaster')
    for(const z of [-.09,-.458,-.866]){
      box(s*.47,0,z,.055,1,.062,wood,'wood')
      rod([s*.462,.262,z],[s*.259,.467,z],.031,wood,'wood')
    }
    for(let j=0;j<3;j++){
      const y=-.125+j*.21
      box(s*.427,y,-.54,.14,.019,.67,walnut,'wood')
      for(let k=0;k<6;k++){
        const z=-.27-k*.102
        const h=.066+.071*Math.abs(Math.sin(j*9+k))
        cyl(s*.417,y+h/2+.01,z,.035,h,k%2?blue:wood,'wood')
        cyl(s*.417,y+h+.015,z,.039,.013,brass,'metal')
        cyl(s*.417,y+h/2+.015,z,.036,.021,cream)
      }
    }
  }
  for(const z of [-.09,-.458,-.866])box(0,.462,z,1,.063,.063,wood,'wood')
  box(0,0,-1.09,2.6,2,.04,cream,'sky')
  box(0,-.299,-.94,1,.416,.04,blue,'wood')
  for(let j=-3;j<=3;j++)box(.16*j,.19,-.936,.016,.59,.03,blue,'wood')
  for(let j=0;j<4;j++)box(0,-.093+j*.18,-.938,1,.012,.03,blue,'wood')
  box(0,-.09,-.919,1,.041,.132,wood,'wood')
  // A bench with a brass rule, vise, drawings and a raised pair of intermeshing gears.
  box(0,-.205,-.452,.795,.063,.496,wood,'wood',.009)
  box(0,-.257,-.474,.729,.052,.399,blue,'wood')
  for(const s of [-1,1])for(const d of [-1,1]){
    box(s*.319,-.367,-.459+d*.157,.065,.266,.063,blue,'wood')
    box(s*.319,-.468,-.459+d*.157,.068,.062,.068,brass,'metal')
  }
  box(-.23,-.171,-.38,.228,.004,.272,blue,'plan')
  box(.176,-.17,-.247,.359,.006,.029,brass,'metal')
  for(let j=0;j<36;j++)box(.003+j*.0099,-.165,-.244,.001,.004,j%5?.01:.019,iron)
  box(.308,-.218,-.197,.095,.107,.052,blue,'',.006)
  rod([.248,-.224,-.146],[.374,-.224,-.146],.006,iron,'metal')
  rod([.306,-.224,-.218],[.306,-.224,-.146],.016,brass,'metal')
  box(.025,-.149,-.526,.48,.05,.177,blue,'',.015)
  for(const [x,y,r,count,id] of [[-.063,.048,.133,24,'gear'],[.145,.128,.077,14,'orbit']]){
    box(x,(y-.126)/2,-.565,.038,y+.126,.038,walnut,'wood')
    rod([x,y,-.609],[x,y,-.378],.017,iron,'metal')
    for(const z of [-.472,-.425])add(new T.TorusGeometry(r,.009,8,64),x,y,z,brass,id)
    for(let j=0;j<count;j++){
      const a=(j+(count===14?.4:0))*2*pi/count
      add(new T.BoxGeometry(.017,.019,.058).rotateZ(a),x+(r+.01)*Math.cos(a),y+(r+.01)*Math.sin(a),-.448,brass,id)
    }
    for(let j=0;j<6;j++){
      const a=j*pi/3
      rod([x,y,-.447],[x+r*Math.cos(a),y+r*Math.sin(a),-.447],.009,brass,id)
    }
    rod([x,y,-.485],[x,y,-.41],.032,brass,id)
  }
  for(let j=0;j<2;j++){
    const x=-.259+.033*j
    rod([x,-.162,-.292],[x+.057,-.162,-.492],.007,j?brass:'#c95228','wood')
  }
  // Turned enamel task lamp with a rolled rim.
  cyl(-.247,.393,-.349,.004,.2,iron)
  cyl(-.247,.299,-.349,.028,.04,brass,'metal')
  cyl(-.247,.237,-.349,.099,.098,blue,'',.019)
  cyl(-.247,.186,-.349,.101,.009,brass,'metal')
  add(new T.SphereGeometry(.033,16,9),-.247,.183,-.349,cream,'light')
}
