# Cabezas 3D (fase 50)

`pack.py` convierte MakeHuman y los paquetes de su comunidad en lo que carga el juego (`public/heads`): la malla del
busto con sus rasgos y gestos, y una pieza por peinado, barba, prenda y sombrero.

```bash
python3 -I tools/heads/pack.py <datos> public/heads
```

`<datos>` no está en el repositorio (son unos 2 GB). Hay que descargarlo de [files.makehumancommunity.org](https://files.makehumancommunity.org/asset_packs/):

- `mh/mpfb`: la extensión [MPFB](https://extensions.blender.org/add-ons/mpfb/) (malla base, rasgos y proporciones).
- `mh/sys`: los recursos del sistema de MakeHuman (`makehuman_system_assets`).
- `packs/<paquete>`: `hair01–03`, `suits01`, `suits03`, `shirts01–02`, `dress01`, `hats01`, `hats03`, `bodyparts05–06` y `faceunits01` (los gestos).

`catalog.json` dice qué se empaqueta y con qué nombre. Con `--all` se empaquetan también todos los candidatos de `review`, para hacer láminas y elegir.
Los rizos, las gafas, las joyas, la gorra de plato, el fonendo y los demás complementos no vienen de ningún paquete: están hechos en `src/head3d/curls.ts` y `src/head3d/extras.ts`.

## Autoría y licencias

La malla base, los rasgos, los gestos, las pieles, los ojos, las cejas, las pestañas y los dientes son del equipo de MakeHuman, con licencia **CC0**.
Las piezas de la comunidad llevan la licencia de su ficha. Las **CC-BY** piden citar a quien las hizo: están aquí y en Ajustes → Créditos. Todas se han recortado al busto, con las texturas en gris (pelo) o con una máscara para teñirlas (ropa).

| Pieza | Original | Autoría | Licencia |
|---|---|---|---|
| eyes | high-poly | MakeHuman Team | CC0 |
| teeth | teeth_base | MakeHuman Team | CC0 |
| tongue | tongue01 | MakeHuman Team | CC0 |
| lash1 | eyelashes01 | MakeHuman Team | CC0 |
| brow-soft | eyebrow001 | MakeHuman Team | CC0 |
| brow-arch | eyebrow005 | MakeHuman Team | CC0 |
| brow-fine | eyebrow010 | MakeHuman Team | CC0 |
| brow-light | eyebrow007 | MakeHuman Team | CC0 |
| brow-thick | eyebrow009 | MakeHuman Team | CC0 |
| brow-straight | eyebrow012 | MakeHuman Team | CC0 |
| brow-full | eyebrow008 | MakeHuman Team | CC0 |
| brow-strong | eyebrow004 | MakeHuman Team | CC0 |
| hair-crop-soft | short02 | MakeHuman Team | CC0 |
| hair-crop-wave | [culturalibre_hair_02](http://www.makehumancommunity.org/node/2892) | culturalibre | CC0 |
| hair-crop-flat | short04 | MakeHuman Team | CC0 |
| hair-side-swept | [elvs_grump_hair](http://www.makehumancommunity.org/node/2796) | Elvaerwyn | CC-BY |
| hair-quiff | [culturalibre_hair_05](http://www.makehumancommunity.org/node/2445) | culturalibre | CC0 |
| hair-bob-side | [toigo_blunt_bob](http://www.makehumancommunity.org/node/1669) | MargaretToigo | CC0 |
| hair-bob-fringe | [toigo_blunt_bob_with_bangs](http://www.makehumancommunity.org/node/1681) | MargaretToigo | CC0 |
| hair-bob-under | [toigo_curled_under_bob](http://www.makehumancommunity.org/node/1677) | MargaretToigo | CC0 |
| hair-bob-angled | [toigo_inverted_bob](http://www.makehumancommunity.org/node/1673) | MargaretToigo | CC0 |
| hair-bob-round | [culturalibre_hair_18](http://www.makehumancommunity.org/node/2482) | culturalibre (de miccall, https://sketchfab.com/3d-models/female-hairs-0a391b6508a241f4b0b399f403ee4602) | CC-BY |
| hair-long-smooth | long01 | MakeHuman Team | CC0 |
| hair-long-straight | [culturalibre_hair_01](http://www.makehumancommunity.org/node/2893) | culturalibre | CC0 |
| hair-long-layers | [sonntag78_junglebook_hair](http://www.makehumancommunity.org/node/174) | sonntag78 | CC0 |
| hair-long-loose | [elvs_daisy_hair](http://www.makehumancommunity.org/node/1859) | Elvaerwyn | CC-BY |
| hair-long-half | [elvs_keylth_hair](http://www.makehumancommunity.org/node/2173) | Elvaerwyn | CC-BY |
| hair-bun-low | [rehmanpolanski_hair_bun_brown](http://www.makehumancommunity.org/node/2477) | RehmanPolanski | CC0 |
| hair-bun-braid | [elvs_reverse_french_braid_bun](http://www.makehumancommunity.org/node/1337) | Elvaerwyn | CC0 |
| hair-bun-high | [elvs_50s_updo](http://www.makehumancommunity.org/node/2001) | Elvaerwyn | CC-BY |
| hair-bun-braids | [elvs_braid_bun](http://www.makehumancommunity.org/node/2177) | Elvaerwyn | CC-BY |
| hair-braid | [elvs_double_mh_braid](http://www.makehumancommunity.org/node/1336) | Elvaerwyn | CC0 |
| hair-pixie-fringe | short03 | MakeHuman Team | CC0 |
| hair-waves-mid | [elvs_ashley_may_hair](http://www.makehumancommunity.org/node/1861) | Elvaerwyn | CC-BY |
| hair-waves-full | [culturalibre_hair_17](http://www.makehumancommunity.org/node/2481) | culturalibre (de miccall, https://sketchfab.com/3d-models/female-hairs-0a391b6508a241f4b0b399f403ee4602) | CC-BY |
| hair-waves-soft | [elvs_short_daisy_hair](http://www.makehumancommunity.org/node/1860) | Elvaerwyn | CC-BY |
| hair-waves-loose | [elvs_that_80s_babe_hair](http://www.makehumancommunity.org/node/2174) | Elvaerwyn | CC-BY |
| beard-full | [grinsegold_beard_sigmund_wip](http://www.makehumancommunity.org/node/877) | grinsegold | CC0 |
| beard-moustache | [rehmanpolanski_moustache_viking](http://www.makehumancommunity.org/node/2615) | RehmanPolanski | CC0 |
| beard-moustache-short | [grinsegold_moustache](http://www.makehumancommunity.org/node/187) | grinsegold | CC-BY |
| beard-long | [elvs_scruffy_beard1](http://www.makehumancommunity.org/node/2611) | Elvaerwyn | CC-BY |
| hat-chef | [elvs_unisex_chef_hat_1](http://www.makehumancommunity.org/node/2967) | Elvaerwyn | CC-BY |
| hat-fedora | fedora01 | MakeHuman Team | CC0 |
| hat-newsboy | [jujube_newsboy_cap](http://www.makehumancommunity.org/node/78) | jujube | CC0 |
| hat-bowler | [culturalibre_cl_bowler_hat](http://www.makehumancommunity.org/node/3089) | culturalibre | CC-BY |
| hat-beanie | [mindfront_knitted_hat_01](http://www.makehumancommunity.org/node/745) | Mindfront | CC-BY |
| cloth-suit-plain | [mindfront_m_suit_01](http://www.makehumancommunity.org/node/390) | Mindfront | CC-BY |
| cloth-suit-tie | [toigo_male_suit_3](http://www.makehumancommunity.org/node/1733) | MargaretToigo | CC0 |
| cloth-suit-double | [toigo_male_double-breasted_suit](http://www.makehumancommunity.org/node/1740) | MargaretToigo | CC0 |
| cloth-suit-classic | male_elegantsuit01 | MakeHuman Team | CC0 |
| cloth-suit-stripe | [toigo_male_suit_tie_and_jacket](http://www.makehumancommunity.org/node/1265) | MargaretToigo | CC0 |
| cloth-suit-bow | [toigo_suit_with_jacket_and_bowtie](http://www.makehumancommunity.org/node/1317) | MargaretToigo | CC0 |
| cloth-dinner | [toigo_suit_with_dinner_jacket](http://www.makehumancommunity.org/node/1746) | MargaretToigo | CC0 |
| cloth-lady-double | [toigo_female_double-breasted_suit](http://www.makehumancommunity.org/node/1742) | MargaretToigo | CC0 |
| cloth-lady-suit | [toigo_female_suit_2](http://www.makehumancommunity.org/node/1739) | MargaretToigo | CC0 |
| cloth-dress-shift | [toigo_shift_dress](http://www.makehumancommunity.org/node/1724) | MargaretToigo | CC0 |
| cloth-dress-halter | [toigo_turtleneck_halter_top](http://www.makehumancommunity.org/node/1642) | MargaretToigo | CC0 |
| cloth-dress-keyhole | [toigo_keyhole_neck_dress](http://www.makehumancommunity.org/node/1613) | MargaretToigo | CC0 |
| cloth-shirt | male_casualsuit01 | MakeHuman Team | CC0 |
| cloth-shirt-stripe | male_casualsuit03 | MakeHuman Team | CC0 |
| cloth-jacket | male_casualsuit05 | MakeHuman Team | CC0 |
| cloth-polo | [namuhekam_male_polo_shirt](http://www.makehumancommunity.org/node/2909) | namuhekam | CC0 |
| cloth-sweater-rib | [toigo_fisherman_sweater](http://www.makehumancommunity.org/node/1187) | MargaretToigo | CC0 |
| cloth-sweater-cable | [mindfront_knitted_sweater_02](http://www.makehumancommunity.org/node/661) | Mindfront | CC-BY |
| cloth-sweater-high | [mindfront_knitted_sweater_01](http://www.makehumancommunity.org/node/660) | Mindfront | CC-BY |
| cloth-cardigan | [mindfront_cardigan_long_open_front](http://www.makehumancommunity.org/node/1528) | Mindfront | CC-BY |
| cloth-nordic | [mindfront_lusekofta](http://www.makehumancommunity.org/node/1527) | Mindfront | CC-BY |
| cloth-blouse-stripe | female_elegantsuit01 | MakeHuman Team | CC0 |
| cloth-blouse-lace | [punkduck_lace_up_blouse](http://www.makehumancommunity.org/node/1775) | punkduck | CC-BY |
| cloth-coveralls | [elvs_male_coveralls_1](http://www.makehumancommunity.org/node/2698) | Elvaerwyn | CC-BY |
| cloth-dungarees | male_worksuit01 | MakeHuman Team | CC0 |
| cloth-hoodie | [elvs_hooded_sweat_jacket1](http://www.makehumancommunity.org/node/1450) | Elvaerwyn | CC-BY |
| cloth-tee-ringer | female_casualsuit01 | MakeHuman Team | CC0 |
| cloth-tee | [toigo_basic_tucked_t-shirt](http://www.makehumancommunity.org/node/1203) | MargaretToigo | CC0 |
| hair-curls-cloud | [cortu_strawberry_cloud_hair](http://www.makehumancommunity.org/node/2808) | Cortu | CC0 |
