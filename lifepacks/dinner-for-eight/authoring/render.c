// Deterministic synthetic photograph fixtures. Build with libcairo.so.2 and
// DejaVu Sans installed. No network, original photographs or embedded text.
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
typedef void C;
extern C *cairo_image_surface_create(int,int,int), *cairo_create(C *), *cairo_pattern_create_linear(double,double,double,double);
extern void cairo_set_source_rgb(C*,double,double,double), cairo_rectangle(C*,double,double,double,double), cairo_fill(C*),
  cairo_arc(C*,double,double,double,double,double), cairo_set_font_size(C*,double), cairo_move_to(C*,double,double),
  cairo_show_text(C*,const char*), cairo_select_font_face(C*,const char*,int,int), cairo_destroy(C*), cairo_surface_destroy(C*),
  cairo_save(C*), cairo_restore(C*), cairo_translate(C*,double,double), cairo_rotate(C*,double),
  cairo_pattern_add_color_stop_rgba(C*,double,double,double,double,double), cairo_set_source(C*,C*), cairo_pattern_destroy(C*);
extern int cairo_surface_write_to_png(C*,const char*);
static C *c;
static void paint(int rgb) { cairo_set_source_rgb(c, (rgb>>16)/255., ((rgb>>8)&255)/255., (rgb&255)/255.); }
static void rect(int x,int y,int w,int h,int rgb) { paint(rgb); cairo_rectangle(c,x,y,w,h); cairo_fill(c); }
static void circle(int x,int y,int r,int rgb) { paint(rgb); cairo_arc(c,x,y,r,0,6.284); cairo_fill(c); }
static void label(int x,int y,int size,int color,const char *s) {
  paint(color); cairo_select_font_face(c,"DejaVu Sans",0,1); cairo_set_font_size(c,size);
  cairo_move_to(c,x,y); cairo_show_text(c,s);
}
static void gloss(int x,int y,int w,int h) {
  C *p=cairo_pattern_create_linear(x,y,x+w,y);
  for(int i=0;i<=20;i++) {
    double a=i/20., v=.15*sin(18*a)+.08*cos(40*a);
    cairo_pattern_add_color_stop_rgba(p,a,v>0,v>0,v>0,fabs(v));
  }
  cairo_set_source(c,p); cairo_rectangle(c,x,y,w,h); cairo_fill(c); cairo_pattern_destroy(p);
}
static void fixture(const char *name,const char *weight) {
  C *s=cairo_image_surface_create(1,740,640);
  c=cairo_create(s);
  srand(644);
  for(int y=0;y<640;y++) rect(0,y,740,1,0xb98962+(int)(9*cos(y/6.)+rand()%6)*0x010101);
  if(!weight) {
    rect(0,0,740,486,0x543625);
    for(int x=86;x<600;x+=302) {
      rect(x,104,260,405,0x9e9181); rect(x+10,132,240,360,0xa4311c);
      for(int j=0;j<360;j++) circle(x+20+rand()%220,146+rand()%330,2+rand()%6,j%3?0xb83a1e:0x902518);
      rect(x+8,265,244,110,0xffefc2); rect(x+10,65,240,60,0x465d56);
      label(x+50,312,27,0x43362b,"TOMATO"); label(x+67,351,24,0x43362b,"BASIL");
      gloss(x,65,260,440);
    }
    rect(0,522,740,19,0x6b3e28); rect(119,548,502,62,0xfff2ab); label(160,590,28,0x302922,"Set aside for Saturday");
  } else {
    cairo_translate(c,370,320); cairo_rotate(c,-0.05); cairo_translate(c,-370,-320);
    rect(106,42,568,592,0x825537); rect(88,25,558,592,0xfbdea2);
    rect(88,46,558,548,0x0e645f);
    for(int i=0;i<110;i++) {
      cairo_save(c); cairo_translate(c,116+rand()%488,232+rand()%293); cairo_rotate(c,(rand()%100)/52.-1);
      rect(-12,-9,51,18,0xbc7230); rect(-12,-7,51,12,0xf0b955); rect(-11,-5,50,3,0xfdd885);
      cairo_restore(c);
    }
    rect(112,68,510,164,0xfff7de);
    for(int i=0;i<12;i++) { cairo_save(c); cairo_translate(c,177,132); cairo_rotate(c,i*0.5236);
      rect(-3,35,6,12,0x087d78); cairo_restore(c); }
    circle(177,132,29,0x087d78);
    label(232,153,67,0x184340,"Sunvale"); label(147,207,27,0x12403d,"Gluten-free brown rice penne");
    rect(113,333,508,237,0xfff9e4);
    label(137,371,19,0x292c25,"Ingredients: brown rice flour, water");
    label(137,406,22,0x292c25,"Dedicated gluten-free line");
    label(137,466,38,0x143939,"NET WT");
    if(weight[0]) label(339,466,48,0x143939,weight);
    else { rect(313,415,277,65,0xa48c69); rect(308,420,275,56,0xc0ab84); }
    rect(126,488,482,66,0xffffff);
    label(139,530,25,0x252724,"ord_home_0001   /   pasta");
    gloss(88,25,558,592);
  }
  if(cairo_surface_write_to_png(s,name)) exit(1);
  cairo_destroy(c); cairo_surface_destroy(s);
}
int main(void) {
  fixture("shelf.png",NULL); fixture("pack.png","250 g"); fixture("large.png","500 g"); fixture("obscured.png","");
}
