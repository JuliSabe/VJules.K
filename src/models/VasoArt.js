// Coordenadas de la ilustración original. Las piezas se dibujan por separado
// para que el contorno se mantenga nítido al rotar los guantes y los zapatos.
const black = '#100b0e', wine = '#56172e', ivory = '#fff9e9', gold = '#ffca23';

function path(c, d, fill, stroke = black, width = 6) {
  const p = new Path2D(d);
  if (fill) { c.fillStyle = fill; c.fill(p); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(p); }
}

export function oval(c, x, y, w, h, color) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x,y,w,h,0,0,Math.PI*2);
  c.fill();
}

export function star(c,x,y,r,color) {
  c.save();
  c.translate(x,y);
  c.scale(r,r);
  path(c,'M0 -1 Q.09 -.11 .83 0 Q.09 .1 0 1 Q-.09 .11 -.83 0 Q-.1 -.11 0 -1',color,null);
  c.restore();
}

function stripes(c,x,w,colors) {
  const g=c.createLinearGradient(x,0,x+w,0);
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
  return g;
}

function flower(c,scale) {
  c.save();
  c.scale(scale,scale);
  for(let i=0;i<6;i++){
    c.rotate(Math.PI/3);
    path(c,'M0 0 C-2 -35 -42 -39 -24 -73 C-12 -91 27 -85 26 -54 Q26 -30 0 0','#b6275b','#080208',5);
    path(c,'M0 -7 Q4 -41 -16 -66 Q6 -55 8 -33 Q20 -53 9 -70 Q35 -51 0 -7','#510c2b',null);
    path(c,'M-21 -58 Q-24 -80 6 -76 Q-13 -73 -21 -58','#ef5682',null);
  }
  oval(c,0,0,18,18,black);
  for(let i=0;i<8;i++){
    c.rotate(Math.PI/4);
    oval(c,0,-11,2,4,'#da3b6a');
  }
  c.restore();
}

function leaf(c) {
  path(c,'M0 0 Q-31 -20 -19 -63 L-14 -56 Q-18 -84 0 -106 Q4 -93 16 -78 L13 -69 Q39 -40 0 0','#732041','#090408',3);
  path(c,'M0 0 L0 -88 M0 -23 L-16 -46 M0 -40 L15 -61 M0 -53 L-12 -68 M0 -10 L14 -32',null,black,3);
}

export function backdrop(c) {
  c.save();
  c.translate(460,606);
  for(let i=0;i<28;i++){
    c.save();
    c.rotate(i*Math.PI/14+.08);
    c.translate(0,-378-12*Math.sin(i*4.6));
    c.rotate(.36*Math.cos(i*8));
    leaf(c);
    c.rotate(.89);
    leaf(c);
    c.restore();
  }
  for(let i=0;i<18;i++){
    c.save();
    c.rotate((i+.34)*Math.PI/9);
    c.translate(0,-370-12*Math.cos(i*7));
    c.rotate(i*.57);
    flower(c,.96+.24*Math.sin(4*i));
    c.restore();
  }
  for(let i=0;i<18;i++){
    c.save();
    c.rotate((i+.85)*Math.PI/9);
    c.translate(0,-412-14*Math.sin(i*5.7));
    flower(c,.27+.1*Math.sin(i*8));
    path(c,'M-2 17 Q-32 15 -41 -5 Q-58 -35 -33 -42 C-14 -47 -14 -22 -28 -24 Q-36 -26 -28 -32 C-44 -35 -43 -15 -25 -7Z','#992551','#100610',3);
    c.restore();
  }
  for(const [r,color] of [[361,'#430a22'],[349,'#ffd599'],[343,wine],[334,'#fcf5df']]){
    oval(c,0,0,r,r,color);
  }
  c.beginPath();
  c.arc(0,0,334,0,Math.PI*2);
  c.clip();
  c.fillStyle='#ef8da6';
  c.fillRect(-350,178,700,170);
  c.fillStyle=wine;
  c.fillRect(-350,176,700,6);
  for(let y=-262;y<176;y+=6){
    for(let x=-285;x<285;x+=6){
      const r=Math.hypot(x,y+18);
      if(r<272) oval(c,x+(y%12?3:0),y,(272-r)*.012,(272-r)*.012,'#ec98a3');
    }
  }
  for(const [x,y,r] of [[-184,-231,19],[175,-217,28],[206,-189,12],[-201,90,16],[-177,121,14],[160,29,23]]){
    star(c,x,y,r,y===29?'white':'#e4889a');
  }
  c.restore();
}

export function glass(c) {
  const pink=stripes(c,320,260,['#fa9caf','#ffdae0','#ea758f','#ffdce2','#bd425e']);
  const drink=stripes(c,336,226,['#d94a70','#fb839a','#f57892','#ff94a6','#da4269']);
  path(c,'M347 411 C285 405 247 398 230 430 C205 473 201 637 318 678 L348 640 Q237 606 247 488 Q250 440 274 442 L341 445Z',pink,wine,8);
  path(c,'M314 422 Q243 408 237 461 Q223 591 301 639',null,'#fff6e8',5);
  path(c,'M321 363 Q352 561 322 700 C311 756 590 756 582 702 Q559 558 582 360Z',pink,wine,8);
  path(c,'M330 371 Q354 581 336 680 Q354 708 544 695 Q570 693 561 656 Q551 509 571 370Z','#fff0cb','#c9536b',3);
  path(c,'M337 420 Q441 439 564 420 Q549 603 561 664 Q573 708 413 698 Q346 697 336 679 Q352 539 337 420Z',drink,'#c64064',3);
  path(c,'M526 385 L551 381 Q538 555 551 676 L522 682 Q514 542 526 385','#fff9e64d',null);
  path(c,'M349 707 Q453 733 566 703 Q573 729 467 731 Q357 729 349 707','#fff5edb0',null);
  for(let i=0;i<37;i++){
    const x=355+Math.sin(i*38.24)**2*182,y=438+(i*43.93)%237,r=2+6*Math.cos(i*3.78)**8;
    oval(c,x,y,r,r*1.1,'#b0325355');
    oval(c,x,y-2,r,r,'#ffb1b999');
    oval(c,x-1,y-3,r*.4,r*.24,'#fff7e7');
  }
  path(c,'M320 397 C308 357 305 340 337 329 C361 321 356 299 400 312 C439 327 453 284 505 304 C534 313 518 325 556 330 C589 334 599 366 562 366 C494 366 514 362 487 377 C458 393 427 356 419 402 C413 431 428 460 409 462 C387 463 419 393 386 393 C355 392 387 475 361 473 C340 473 366 389 338 399 Q322 403 320 397Z','#fff6dc','#763835',7);
  path(c,'M332 359 Q335 346 350 346 M362 330 Q373 317 395 326 M450 316 Q498 297 521 333 M537 344 Q563 343 565 353',null,'#fffef6',8);
  path(c,'M357 349 Q361 332 376 340 Q383 333 394 342 M477 325 Q499 320 503 338 Q517 329 525 341',null,'#edd3a3',3);
  path(c,'M330 480 H566 V503 H558 V512 H550 V521 H542 V529 H485 V522 H477 V514 H469 V505 H461 V496 H453 V505 H445 V514 H437 V522 H429 V529 H372 V521 H364 V513 H356 V505 H348 V496 H340 V487 H330Z','#080609',null);
  c.fillStyle=black;
  for(let i=0;i<4;i++) c.fillRect(324-8*i,487+i*8,9,9);
  c.fillStyle='white';
  for(const x of [397,510]) for(let j=0;j<3;j++) for(let k=0;k<2;k++) c.fillRect(x+j*8+k*16,512-j*8,8,8);
  path(c,'M431 576 Q456 599 489 573 M427 580 Q428 572 437 571',null,black,5);
  for(const [x,y] of [[492,553],[500,549],[498,563]]) oval(c,x,y,2.6,2.6,black);
}

export function trophy(c,x,y,angle) {
  c.save();
  c.translate(x,y);
  c.rotate(angle);
  const metal=stripes(c,-44,88,['#c67507','#fff4a0','#ffd121','#efa410','#fff26b']);
  path(c,'M-37 7 Q-85 -5 -62 39 Q-52 61 -27 64 M38 7 Q85 -5 62 39 Q52 61 27 64',null,'#561d0a',12);
  path(c,'M-37 7 Q-85 -5 -62 39 Q-52 61 -27 64 M38 7 Q85 -5 62 39 Q52 61 27 64',null,gold,5);
  path(c,'M-11 71 H11 L21 116 H-21Z M-42 0 H42 Q43 85 0 85 Q-43 85 -42 0Z',metal,'#57250e',5);
  path(c,'M-44 -5 H44 Q51 0 44 5 H-44 Q-51 0 -44 -5Z M-28 111 H28 L33 121 H-33Z',metal,'#552312',4);
  path(c,'M-35 121 H35 V162 H-35Z','#944724','#491b0b',5);
  path(c,'M-29 127 H29 V156 H-29Z',metal,'#662a13',2);
  path(c,'M-32 10 Q-31 51 -16 63',null,'#fff7b6',5);
  c.fillStyle='#b96a12';
  c.font='900 44px Arial';
  c.fillText('1',-12,55);
  star(c,30,-5,17,'white');
  c.restore();
}

export function glove(c,thumb) {
  if(thumb){
    path(c,'M-27 28 Q-45 17 -36 -6 Q-22 -25 -31 -46 C-44 -78 -5 -79 -2 -44 Q27 -61 33 -30 Q49 -23 41 -8 Q59 9 35 26 Q14 42 -6 40 Q-27 55 -40 29 Q-44 17 -37 15Z',ivory);
    path(c,'M-2 -44 C-1 -29 -22 -24 -8 -10 Q5 1 33 -30 M0 -7 Q3 20 25 9 L41 -8 M10 13 Q18 36 35 23',null,black,5);
    path(c,'M-31 -5 Q-25 16 -13 17 L-22 25 Q2 40 15 30 Q-19 43 -31 18Z','#c3bcb1',null);
  } else {
    path(c,'M-33 -21 C-17 -59 38 -45 24 -24 Q50 -22 39 2 Q46 13 35 23 Q31 46 -2 40 Q-25 38 -32 25 Q-52 31 -49 4 Q-47 -19 -33 -21Z',ivory);
    path(c,'M24 -24 Q14 -17 3 -24 M39 2 Q31 6 24 5 M35 23 Q27 26 20 22 M-34 -19 Q-38 -8 -34 -1',null,black,4);
    for(let i=-1;i<=1;i++) oval(c,-10,i*11,8,1.9,black);
    path(c,'M-34 8 Q-14 34 28 29 Q0 47 -29 26Z','#c9c2b6',null);
  }
}

export function shoe(c,sole) {
  path(c,'M-38 -16 Q-52 6 -36 32 L-31 51 Q12 66 67 44 Q96 30 89 1 C89 -42 45 -49 12 -27 Q-12 -56 -38 -16Z',ivory,black,7);
  path(c,'M-30 34 Q33 51 84 13 L85 26 Q56 59 -31 51Z','#c7beb0',black,4);
  path(c,'M-29 -16 Q-21 2 4 -13 Q14 -9 14 -24 M6 -11 Q12 1 24 0',null,black,4);
  path(c,'M20 -22 Q48 -38 66 -17',null,'white',7);
  if(sole>0){
    c.save();
    c.globalAlpha=sole;
    path(c,'M-23 40 Q8 27 21 -4 C50 -52 101 -16 81 23 Q65 57 -22 52Z','#c4beb1',black,5);
    path(c,'M-10 38 L7 50 M-2 33 L18 49',null,black,3);
    c.restore();
  }
}
