-- Bourgade · chargement du catalogue (34958 communes, COG 2026) dans Supabase. Généré par scripts/make_seed.py.
-- Source : https://raw.githubusercontent.com/vmlrobin-stack/francedex/67d8bb50cf51c1db91bdab693112de45bfa55610/data/communes.tsv
create extension if not exists http with schema extensions;
select extensions.http_set_curlopt('CURLOPT_TIMEOUT', '120');
drop table if exists _src;
create temp table _src as select content from extensions.http_get('https://raw.githubusercontent.com/vmlrobin-stack/francedex/67d8bb50cf51c1db91bdab693112de45bfa55610/data/communes.tsv');
do $$ begin if (select length(content) from _src) < 1000000 then raise exception 'catalogue illisible'; end if; end $$;
insert into public.communes (code, nom, dep, reg, population, tier, flags)
select a[1], a[2], a[3], d.reg, nullif(a[4], '')::int, a[5]::smallint, a[6]::int
from (select string_to_array(l, E'\t') a, n from _src, string_to_table(_src.content, E'\n') with ordinality s(l, n)) x
join (values ('01', '84'), ('02', '32'), ('03', '84'), ('04', '93'), ('05', '93'), ('06', '93'), ('07', '84'), ('08', '44'), ('09', '76'), ('10', '44'), ('11', '76'), ('12', '76'), ('13', '93'), ('14', '28'), ('15', '84'), ('16', '75'), ('17', '75'), ('18', '24'), ('19', '75'), ('21', '27'), ('22', '53'), ('23', '75'), ('24', '75'), ('25', '27'), ('26', '84'), ('27', '28'), ('28', '24'), ('29', '53'), ('2A', '94'), ('2B', '94'), ('30', '76'), ('31', '76'), ('32', '76'), ('33', '75'), ('34', '76'), ('35', '53'), ('36', '24'), ('37', '24'), ('38', '84'), ('39', '27'), ('40', '75'), ('41', '24'), ('42', '84'), ('43', '84'), ('44', '52'), ('45', '24'), ('46', '76'), ('47', '75'), ('48', '76'), ('49', '52'), ('50', '28'), ('51', '44'), ('52', '44'), ('53', '52'), ('54', '44'), ('55', '44'), ('56', '53'), ('57', '44'), ('58', '27'), ('59', '32'), ('60', '32'), ('61', '28'), ('62', '32'), ('63', '84'), ('64', '75'), ('65', '76'), ('66', '76'), ('67', '44'), ('68', '44'), ('69', '84'), ('70', '27'), ('71', '27'), ('72', '52'), ('73', '84'), ('74', '84'), ('75', '11'), ('76', '28'), ('77', '11'), ('78', '11'), ('79', '75'), ('80', '32'), ('81', '76'), ('82', '76'), ('83', '93'), ('84', '93'), ('85', '52'), ('86', '75'), ('87', '75'), ('88', '44'), ('89', '27'), ('90', '27'), ('91', '11'), ('92', '11'), ('93', '11'), ('94', '11'), ('95', '11'), ('971', '01'), ('972', '02'), ('973', '03'), ('974', '04'), ('975', 'COM'), ('976', '06'), ('987', 'COM'), ('988', 'COM')) d(dep, reg) on d.dep = x.a[3]
where x.n > 1 and x.a[1] ~ '^[0-9AB]{5}$'
on conflict (code) do update set nom = excluded.nom, dep = excluded.dep, reg = excluded.reg, population = excluded.population,
  tier = excluded.tier, flags = excluded.flags;
do $$ begin if (select count(*) from public.communes) <> 34958 then raise exception 'catalogue incomplet : % communes', (select count(*) from public.communes); end if; end $$;
drop table if exists _src;
