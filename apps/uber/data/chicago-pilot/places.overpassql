[out:json][timeout:45][bbox:41.83,-87.70,41.94,-87.60];
(
  nwr["tourism"="hotel"]["name"];
  nwr["amenity"~"^(restaurant|cafe|hospital|clinic|library|townhall)$"]["name"];
  nwr["shop"~"^(supermarket|department_store|mall)$"]["name"];
  nwr["tourism"~"^(museum|gallery|attraction)$"]["name"];
  nwr["railway"="station"]["name"];
);
out body center;
