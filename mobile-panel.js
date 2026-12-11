// Reserve the panel's actual height, including expanded settings and safe areas.
const annotationPanel=document.querySelector('aside');
const mobilePanelQuery=matchMedia('(max-width:720px)');
function updateAnnotationViewport(){
 const viewport=window.visualViewport;
 const mobile=mobilePanelQuery.matches;
 const inset=mobile&&viewport?Math.max(0,window.innerHeight-viewport.height-viewport.offsetTop):0;
 document.documentElement.style.setProperty('--keyboard-inset',inset+'px');
 document.documentElement.style.setProperty('--annotation-max-height',Math.round((viewport?.height||window.innerHeight)*.55)+'px');
 document.documentElement.style.setProperty('--annotation-height',mobile?annotationPanel.getBoundingClientRect().height+'px':'0px');
}
new ResizeObserver(updateAnnotationViewport).observe(annotationPanel);
window.addEventListener('resize',updateAnnotationViewport);
window.visualViewport?.addEventListener('resize',updateAnnotationViewport);
window.visualViewport?.addEventListener('scroll',updateAnnotationViewport);
mobilePanelQuery.addEventListener('change',updateAnnotationViewport);
updateAnnotationViewport();