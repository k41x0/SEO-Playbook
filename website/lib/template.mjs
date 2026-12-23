import {load} from 'cheerio';
import {rows,base,origin,esc,url,link} from './inventory.mjs';
import {toc,schema} from './features.mjs';
import {socialModel,renderSocialHead} from './social-head.mjs';
import {siteHeader,siteFooter,sideNavigation,presentContent} from './presentation.mjs';
export function page(r,$,description,titleOverride,groups=new Map()){
 const presented=presentContent(r,$,groups);
 const outline=load(presented,null,false);
 const parent=rows.find(t=>t.type==='domain'&&t.route===r.parent);
 const crumb=r.type==='root'?'':'<nav class="breadcrumbs" aria-label="Breadcrumb"><ol><li><a href="'+esc(url(rows[0]))+'">SEO-Playbook</a></li>'+(r.type==='topic'?'<li>'+link(parent)+'</li>':'')+'<li aria-current="page">'+esc(r.title)+'</li></ol></nav>';
 const crumbBar=r.type==='root'?'':'<div class="nav-crumb-bar"><button type="button" class="layout-sidebar-toggle" data-layout-sidebar-toggle aria-controls="global-arc-sidebar" aria-label="Hide sidebar" aria-expanded="true" title="Hide sidebar"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/></svg></button>'+crumb+'</div>';
 const verification=r.type==='root'&&origin==='https://k41x0.github.io'&&base==='/SEO-Playbook'?'<meta name="google-site-verification" content="Er9ANId3K6sXEe1Z2nbrJC1qiZBqE7Qknp1RS0HwSyk">':'';
 return '<!doctype html><html lang="en" prefix="og: https://ogp.me/ns#"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(titleOverride||r.title+' | SEO-Playbook')+'</title>'+(description?'<meta name="description" content="'+esc(description)+'">':'')+'<link rel="canonical" href="'+esc(origin+url(r))+'"><link rel="stylesheet" href="'+base+'/assets/site.css">'+($('.katex').length?'<link rel="stylesheet" href="'+base+'/assets/katex/katex.min.css">':'')+'' +verification+renderSocialHead(socialModel(r,{title:titleOverride,description},origin,base))+schema(r,description)+'</head><body class="page-'+r.type+'">'+siteHeader(r.type==='root')+crumbBar+'<div class="page-frame">'+sideNavigation(r,groups)+'<main id="main" tabindex="-1"><h1>'+esc(r.h1??r.title)+'</h1>'+(r.type==='root'?'':r.type==='domain'&&outline('nav[data-authored-navigation="1"]').length?'':toc(outline))+presented+'</main></div>' +siteFooter(r.type==='root')+'<script src="'+esc(base+'/assets/presentation.js')+'" defer></script></body></html>';
}
