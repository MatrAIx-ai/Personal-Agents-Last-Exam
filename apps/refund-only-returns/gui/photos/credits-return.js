// The only return destinations are validated local portal routes.
const link=document.querySelector('nav a');
const destination=new URLSearchParams(location.search).get('return');
if(destination&&/^\/#page=(?:order|review|status)&order=[A-Za-z0-9_-]{1,80}(?:&request=[A-Za-z0-9_-]{1,80})?$/.test(destination))link.href=destination;
