# RISK-001 · Motor multiamenaza

Corte 2026-12-09. Lote sintético de 910 inmuebles y 929 pares aplicables. Se incluyen 19 pares con evidencia poligonal de otra amenaza.

## Baseline

| Amenaza | Pares | Evaluables | Bajo | Moderado | Alto | Crítico | No evaluables | Mín. | Máx. |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| deslizamiento | 348 | 334 | 264 | 62 | 8 | 0 | 14 | 0.4839 | 68.5776 |
| incendio_forestal | 90 | 88 | 77 | 11 | 0 | 0 | 2 | 0.5284 | 40.4391 |
| inundacion | 491 | 469 | 322 | 127 | 20 | 0 | 22 | 0.4005 | 68.6381 |

Cada fila usa como denominador los pares aplicables de su amenaza. Los motivos pueden coexistir en un mismo par.

- deslizamiento · estado_estructural (desconocido) 10, material_predominante (desconocido) 4.
- incendio_forestal · estado_estructural (desconocido) 2.
- inundacion · estado_estructural (desconocido) 11, material_predominante (desconocido) 11.

## Inspección

- alta · 181 inmuebles.
- baja · 67 inmuebles.
- media · 623 inmuebles.
- urgente · 39 inmuebles.

## Distribución de componentes y puntaje

Las tablas usan los pares evaluables. Los componentes van de 0 a 1 y el puntaje de 0 a 100. Los percentiles interpolan linealmente sobre posiciones (n−1)p. La distribución social incluye el cero contractual de comercios sin hogares y el JSON registra cuántos pares tienen vulnerabilidad social aplicable.

### Todas

| Uso | Variable | n | Mín. | Máx. | Media | Mediana | P25 | P75 | P90 | P95 | P99 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Comercial | amenaza | 23 | 0.2387 | 0.9872 | 0.6176 | 0.5960 | 0.5393 | 0.7823 | 0.9663 | 0.9830 | 0.9866 |
| Comercial | vulnerabilidad_fisica | 23 | 0.2000 | 0.9850 | 0.5959 | 0.6525 | 0.4425 | 0.7650 | 0.9045 | 0.9795 | 0.9850 |
| Comercial | vulnerabilidad_social | 23 | 0.0000 | 0.0000 | 0.0000 | 0.0000 | 0.0000 | 0.0000 | 0.0000 | 0.0000 | 0.0000 |
| Comercial | vulnerabilidad | 23 | 0.2000 | 0.9850 | 0.5959 | 0.6525 | 0.4425 | 0.7650 | 0.9045 | 0.9795 | 0.9850 |
| Comercial | exposicion | 23 | 0.1833 | 1.0000 | 0.5601 | 0.5500 | 0.4042 | 0.6458 | 0.9367 | 0.9958 | 1.0000 |
| Comercial | puntaje | 23 | 3.5237 | 38.4420 | 19.2441 | 17.8446 | 12.2072 | 26.2533 | 34.8118 | 36.4078 | 38.0221 |
| Mixto | amenaza | 105 | 0.2308 | 1.0000 | 0.6821 | 0.6120 | 0.5713 | 0.9540 | 0.9802 | 0.9856 | 0.9986 |
| Mixto | vulnerabilidad_fisica | 105 | 0.2000 | 0.9850 | 0.6070 | 0.6625 | 0.4425 | 0.7750 | 0.8950 | 0.9620 | 0.9825 |
| Mixto | vulnerabilidad_social | 105 | 0.0000 | 1.0000 | 0.2720 | 0.2500 | 0.1667 | 0.4000 | 0.5000 | 0.5800 | 0.9867 |
| Mixto | vulnerabilidad | 105 | 0.1335 | 0.8425 | 0.4730 | 0.4717 | 0.3382 | 0.5975 | 0.6925 | 0.7230 | 0.7898 |
| Mixto | exposicion | 105 | 0.3083 | 1.0000 | 0.7852 | 0.7833 | 0.6250 | 1.0000 | 1.0000 | 1.0000 | 1.0000 |
| Mixto | puntaje | 105 | 5.5908 | 68.6381 | 24.9810 | 21.3598 | 14.5420 | 33.1118 | 46.0762 | 57.2326 | 66.4466 |
| Residencial | amenaza | 763 | 0.2000 | 1.0000 | 0.6865 | 0.6107 | 0.5618 | 0.9620 | 0.9873 | 0.9940 | 1.0000 |
| Residencial | vulnerabilidad_fisica | 763 | 0.2000 | 0.9850 | 0.5634 | 0.5550 | 0.3400 | 0.7750 | 0.8800 | 0.9300 | 0.9850 |
| Residencial | vulnerabilidad_social | 763 | 0.0000 | 1.0000 | 0.2551 | 0.2500 | 0.1000 | 0.3333 | 0.5000 | 0.6667 | 1.0000 |
| Residencial | vulnerabilidad | 763 | 0.1200 | 0.9610 | 0.4401 | 0.4375 | 0.3105 | 0.5610 | 0.6577 | 0.7175 | 0.8488 |
| Residencial | exposicion | 763 | 0.1250 | 1.0000 | 0.5891 | 0.5000 | 0.3750 | 0.8750 | 1.0000 | 1.0000 | 1.0000 |
| Residencial | puntaje | 763 | 0.4005 | 68.5776 | 17.5002 | 14.4057 | 8.3922 | 24.1327 | 35.0643 | 43.8325 | 57.6867 |
| Todos | amenaza | 891 | 0.2000 | 1.0000 | 0.6842 | 0.6104 | 0.5624 | 0.9607 | 0.9860 | 0.9940 | 1.0000 |
| Todos | vulnerabilidad_fisica | 891 | 0.2000 | 0.9850 | 0.5694 | 0.5675 | 0.3400 | 0.7750 | 0.8950 | 0.9350 | 0.9850 |
| Todos | vulnerabilidad_social | 891 | 0.0000 | 1.0000 | 0.2505 | 0.2500 | 0.1000 | 0.3333 | 0.5000 | 0.6667 | 1.0000 |
| Todos | vulnerabilidad | 891 | 0.1200 | 0.9850 | 0.4480 | 0.4495 | 0.3118 | 0.5731 | 0.6635 | 0.7260 | 0.8590 |
| Todos | exposicion | 891 | 0.1250 | 1.0000 | 0.6115 | 0.6250 | 0.3750 | 0.8750 | 1.0000 | 1.0000 | 1.0000 |
| Todos | puntaje | 891 | 0.4005 | 68.6381 | 18.4268 | 14.8874 | 8.9202 | 25.2606 | 36.5838 | 45.7193 | 59.4297 |

### deslizamiento

| Uso | Variable | n | Mín. | Máx. | Media | Mediana | P25 | P75 | P90 | P95 | P99 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Comercial | amenaza | 11 | 0.2400 | 0.9872 | 0.5879 | 0.6012 | 0.3298 | 0.7902 | 0.9676 | 0.9774 | 0.9852 |
| Comercial | vulnerabilidad_fisica | 11 | 0.2225 | 0.9850 | 0.6555 | 0.6750 | 0.5250 | 0.7700 | 0.9850 | 0.9850 | 0.9850 |
| Comercial | vulnerabilidad_social | 11 | 0.0000 | 0.0000 | 0.0000 | 0.0000 | 0.0000 | 0.0000 | 0.0000 | 0.0000 | 0.0000 |
| Comercial | vulnerabilidad | 11 | 0.2225 | 0.9850 | 0.6555 | 0.6750 | 0.5250 | 0.7700 | 0.9850 | 0.9850 | 0.9850 |
| Comercial | exposicion | 11 | 0.1833 | 1.0000 | 0.5303 | 0.4417 | 0.3500 | 0.6458 | 1.0000 | 1.0000 | 1.0000 |
| Comercial | puntaje | 11 | 3.5237 | 38.4420 | 18.8760 | 17.8446 | 10.1562 | 25.9031 | 35.2794 | 36.8607 | 38.1257 |
| Mixto | amenaza | 38 | 0.2308 | 0.9812 | 0.5406 | 0.5718 | 0.3430 | 0.6201 | 0.7376 | 0.9372 | 0.9766 |
| Mixto | vulnerabilidad_fisica | 38 | 0.2176 | 0.9850 | 0.6094 | 0.6750 | 0.3350 | 0.7750 | 0.8950 | 0.9017 | 0.9684 |
| Mixto | vulnerabilidad_social | 38 | 0.0000 | 0.6667 | 0.2117 | 0.2000 | 0.1190 | 0.2670 | 0.4300 | 0.5000 | 0.6050 |
| Mixto | vulnerabilidad | 38 | 0.1335 | 0.7902 | 0.4503 | 0.4804 | 0.2860 | 0.5615 | 0.6348 | 0.6727 | 0.7705 |
| Mixto | exposicion | 38 | 0.3750 | 1.0000 | 0.8206 | 0.8917 | 0.6854 | 1.0000 | 1.0000 | 1.0000 | 1.0000 |
| Mixto | puntaje | 38 | 5.5908 | 46.2074 | 19.0993 | 14.9924 | 11.6396 | 26.7952 | 32.2137 | 36.5799 | 44.2261 |
| Residencial | amenaza | 285 | 0.2160 | 1.0000 | 0.5931 | 0.5840 | 0.3352 | 0.6756 | 0.9599 | 0.9771 | 1.0000 |
| Residencial | vulnerabilidad_fisica | 285 | 0.2176 | 0.9850 | 0.6445 | 0.6625 | 0.4550 | 0.7825 | 0.9400 | 0.9850 | 0.9850 |
| Residencial | vulnerabilidad_social | 285 | 0.0000 | 1.0000 | 0.2587 | 0.2500 | 0.0769 | 0.3333 | 0.5000 | 0.6667 | 1.0000 |
| Residencial | vulnerabilidad | 285 | 0.1335 | 0.9370 | 0.4902 | 0.5044 | 0.3619 | 0.5983 | 0.6894 | 0.7355 | 0.8590 |
| Residencial | exposicion | 285 | 0.1250 | 1.0000 | 0.5693 | 0.5000 | 0.3750 | 0.7500 | 1.0000 | 1.0000 | 1.0000 |
| Residencial | puntaje | 285 | 0.4839 | 68.5776 | 16.4080 | 12.5200 | 7.3555 | 20.7624 | 33.8561 | 42.5735 | 64.7882 |
| Todos | amenaza | 334 | 0.2160 | 1.0000 | 0.5869 | 0.5830 | 0.3286 | 0.6581 | 0.9600 | 0.9760 | 1.0000 |
| Todos | vulnerabilidad_fisica | 334 | 0.2176 | 0.9850 | 0.6408 | 0.6750 | 0.4425 | 0.7750 | 0.9265 | 0.9850 | 0.9850 |
| Todos | vulnerabilidad_social | 334 | 0.0000 | 1.0000 | 0.2448 | 0.2000 | 0.0000 | 0.3333 | 0.5000 | 0.6667 | 1.0000 |
| Todos | vulnerabilidad | 334 | 0.1335 | 0.9850 | 0.4911 | 0.5000 | 0.3612 | 0.5983 | 0.6910 | 0.7555 | 0.9022 |
| Todos | exposicion | 334 | 0.1250 | 1.0000 | 0.5966 | 0.6042 | 0.3750 | 0.8750 | 1.0000 | 1.0000 | 1.0000 |
| Todos | puntaje | 334 | 0.4839 | 68.5776 | 16.7955 | 13.5599 | 7.8673 | 21.5234 | 33.8709 | 42.4399 | 63.6346 |

### incendio_forestal

| Uso | Variable | n | Mín. | Máx. | Media | Mediana | P25 | P75 | P90 | P95 | P99 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Comercial | amenaza | 2 | 0.5800 | 0.5960 | 0.5880 | 0.5880 | 0.5840 | 0.5920 | 0.5944 | 0.5952 | 0.5958 |
| Comercial | vulnerabilidad_fisica | 2 | 0.2000 | 0.4800 | 0.3400 | 0.3400 | 0.2700 | 0.4100 | 0.4520 | 0.4660 | 0.4772 |
| Comercial | vulnerabilidad_social | 2 | 0.0000 | 0.0000 | 0.0000 | 0.0000 | 0.0000 | 0.0000 | 0.0000 | 0.0000 | 0.0000 |
| Comercial | vulnerabilidad | 2 | 0.2000 | 0.4800 | 0.3400 | 0.3400 | 0.2700 | 0.4100 | 0.4520 | 0.4660 | 0.4772 |
| Comercial | exposicion | 2 | 0.5250 | 0.9583 | 0.7417 | 0.7417 | 0.6333 | 0.8500 | 0.9150 | 0.9367 | 0.9540 |
| Comercial | puntaje | 2 | 6.0900 | 27.4160 | 16.7530 | 16.7530 | 11.4215 | 22.0845 | 25.2834 | 26.3497 | 27.2027 |
| Mixto | amenaza | 8 | 0.2360 | 1.0000 | 0.6010 | 0.6036 | 0.5678 | 0.6242 | 0.7424 | 0.8712 | 0.9742 |
| Mixto | vulnerabilidad_fisica | 8 | 0.2000 | 0.9675 | 0.5972 | 0.5675 | 0.3050 | 0.9675 | 0.9675 | 0.9675 | 0.9675 |
| Mixto | vulnerabilidad_social | 8 | 0.1000 | 0.5000 | 0.3475 | 0.3651 | 0.2375 | 0.5000 | 0.5000 | 0.5000 | 0.5000 |
| Mixto | vulnerabilidad | 8 | 0.2440 | 0.7805 | 0.4973 | 0.4874 | 0.3110 | 0.6841 | 0.7205 | 0.7505 | 0.7745 |
| Mixto | exposicion | 8 | 0.5000 | 1.0000 | 0.9000 | 1.0000 | 0.9250 | 1.0000 | 1.0000 | 1.0000 | 1.0000 |
| Mixto | puntaje | 8 | 8.0299 | 40.4391 | 25.2621 | 25.4336 | 16.2092 | 34.6976 | 37.9666 | 39.2029 | 40.1918 |
| Residencial | amenaza | 78 | 0.2072 | 1.0000 | 0.5827 | 0.5776 | 0.5156 | 0.6350 | 0.9786 | 1.0000 | 1.0000 |
| Residencial | vulnerabilidad_fisica | 78 | 0.2000 | 0.9350 | 0.4379 | 0.3400 | 0.2000 | 0.5675 | 0.7950 | 0.8275 | 0.9350 |
| Residencial | vulnerabilidad_social | 78 | 0.0000 | 1.0000 | 0.2198 | 0.2000 | 0.0000 | 0.3333 | 0.5000 | 0.5000 | 1.0000 |
| Residencial | vulnerabilidad | 78 | 0.1200 | 0.9610 | 0.3507 | 0.3111 | 0.2080 | 0.4237 | 0.6013 | 0.6575 | 0.8070 |
| Residencial | exposicion | 78 | 0.1250 | 1.0000 | 0.5721 | 0.5625 | 0.3750 | 0.7500 | 1.0000 | 1.0000 | 1.0000 |
| Residencial | puntaje | 78 | 0.5284 | 39.5213 | 11.2328 | 9.8358 | 4.6118 | 15.0302 | 21.1409 | 28.4329 | 35.9912 |
| Todos | amenaza | 88 | 0.2072 | 1.0000 | 0.5845 | 0.5800 | 0.5330 | 0.6284 | 0.9786 | 1.0000 | 1.0000 |
| Todos | vulnerabilidad_fisica | 88 | 0.2000 | 0.9675 | 0.4502 | 0.3400 | 0.2000 | 0.6875 | 0.7950 | 0.9350 | 0.9675 |
| Todos | vulnerabilidad_social | 88 | 0.0000 | 1.0000 | 0.2264 | 0.2000 | 0.0000 | 0.3333 | 0.5000 | 0.5000 | 1.0000 |
| Todos | vulnerabilidad | 88 | 0.1200 | 0.9610 | 0.3637 | 0.3200 | 0.2200 | 0.4616 | 0.6453 | 0.6793 | 0.8040 |
| Todos | exposicion | 88 | 0.1250 | 1.0000 | 0.6058 | 0.6250 | 0.3750 | 0.8750 | 1.0000 | 1.0000 | 1.0000 |
| Todos | puntaje | 88 | 0.5284 | 40.4391 | 12.6336 | 10.4676 | 4.7471 | 16.1180 | 28.0248 | 33.2747 | 39.6406 |

### inundacion

| Uso | Variable | n | Mín. | Máx. | Media | Mediana | P25 | P75 | P90 | P95 | P99 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Comercial | amenaza | 10 | 0.2387 | 0.9847 | 0.6561 | 0.5927 | 0.5502 | 0.8622 | 0.9493 | 0.9670 | 0.9811 |
| Comercial | vulnerabilidad_fisica | 10 | 0.2225 | 0.9300 | 0.5815 | 0.6025 | 0.4425 | 0.7494 | 0.8152 | 0.8726 | 0.9185 |
| Comercial | vulnerabilidad_social | 10 | 0.0000 | 0.0000 | 0.0000 | 0.0000 | 0.0000 | 0.0000 | 0.0000 | 0.0000 | 0.0000 |
| Comercial | vulnerabilidad | 10 | 0.2225 | 0.9300 | 0.5815 | 0.6025 | 0.4425 | 0.7494 | 0.8152 | 0.8726 | 0.9185 |
| Comercial | exposicion | 10 | 0.3000 | 0.8500 | 0.5567 | 0.5667 | 0.4375 | 0.6292 | 0.7375 | 0.7937 | 0.8387 |
| Comercial | puntaje | 10 | 4.5138 | 36.5332 | 20.1473 | 17.9786 | 14.5648 | 25.6861 | 33.3004 | 34.9168 | 36.2099 |
| Mixto | amenaza | 59 | 0.2400 | 0.9987 | 0.7841 | 0.9440 | 0.6037 | 0.9687 | 0.9840 | 0.9923 | 0.9971 |
| Mixto | vulnerabilidad_fisica | 59 | 0.2225 | 0.9825 | 0.6068 | 0.6625 | 0.4425 | 0.7625 | 0.8550 | 0.9075 | 0.9825 |
| Mixto | vulnerabilidad_social | 59 | 0.0000 | 1.0000 | 0.3006 | 0.2500 | 0.1667 | 0.4222 | 0.5000 | 0.6292 | 1.0000 |
| Mixto | vulnerabilidad | 59 | 0.1335 | 0.8425 | 0.4843 | 0.4655 | 0.3655 | 0.6072 | 0.6951 | 0.7143 | 0.7878 |
| Mixto | exposicion | 59 | 0.3083 | 1.0000 | 0.7468 | 0.7500 | 0.6250 | 0.9708 | 1.0000 | 1.0000 | 1.0000 |
| Mixto | puntaje | 59 | 5.6040 | 68.6381 | 28.7311 | 24.7862 | 15.1638 | 37.4377 | 55.8077 | 59.4746 | 67.4709 |
| Residencial | amenaza | 400 | 0.2000 | 1.0000 | 0.7734 | 0.9460 | 0.5942 | 0.9762 | 0.9920 | 0.9960 | 0.9993 |
| Residencial | vulnerabilidad_fisica | 400 | 0.2225 | 0.9825 | 0.5302 | 0.5175 | 0.2975 | 0.7169 | 0.8550 | 0.8790 | 0.9825 |
| Residencial | vulnerabilidad_social | 400 | 0.0000 | 1.0000 | 0.2594 | 0.2500 | 0.1250 | 0.3333 | 0.5000 | 0.6667 | 1.0000 |
| Residencial | vulnerabilidad | 400 | 0.1335 | 0.9265 | 0.4219 | 0.4132 | 0.2935 | 0.5308 | 0.6247 | 0.6810 | 0.7800 |
| Residencial | exposicion | 400 | 0.1250 | 1.0000 | 0.6066 | 0.5625 | 0.3750 | 0.8750 | 1.0000 | 1.0000 | 1.0000 |
| Residencial | puntaje | 400 | 0.4005 | 62.1488 | 19.5005 | 16.2404 | 9.8134 | 26.1325 | 38.5935 | 45.9090 | 57.1308 |
| Todos | amenaza | 469 | 0.2000 | 1.0000 | 0.7722 | 0.9447 | 0.5927 | 0.9753 | 0.9913 | 0.9957 | 0.9993 |
| Todos | vulnerabilidad_fisica | 469 | 0.2225 | 0.9825 | 0.5409 | 0.5425 | 0.2975 | 0.7375 | 0.8550 | 0.9075 | 0.9825 |
| Todos | vulnerabilidad_social | 469 | 0.0000 | 1.0000 | 0.2591 | 0.2500 | 0.1250 | 0.3333 | 0.5000 | 0.6667 | 1.0000 |
| Todos | vulnerabilidad | 469 | 0.1335 | 0.9300 | 0.4331 | 0.4255 | 0.3055 | 0.5445 | 0.6445 | 0.7097 | 0.8212 |
| Todos | exposicion | 469 | 0.1250 | 1.0000 | 0.6231 | 0.6250 | 0.3750 | 0.8750 | 1.0000 | 1.0000 | 1.0000 |
| Todos | puntaje | 469 | 0.4005 | 68.6381 | 20.6755 | 17.3287 | 10.3163 | 27.8539 | 40.2732 | 47.9670 | 58.9167 |

## Qué limita los puntajes

El máximo observado fue **68.64**. En los pares que lo alcanzan, amenaza ≥ 0.9627, vulnerabilidad combinada ≥ 0.7130 y exposición ≥ 1.0000.

| Amenaza | Máximo observado | Máx. con A=1 | Máx. con V=1 | Máx. con E=1 | Cota marginal |
| --- | ---: | ---: | ---: | ---: | ---: |
| Todas | 68.64 | 72.80 | 100.00 | 83.86 | 98.50 |
| deslizamiento | 68.58 | 72.80 | 100.00 | 81.44 | 98.50 |
| incendio_forestal | 40.44 | 69.48 | 100.00 | 63.23 | 96.10 |
| inundacion | 68.64 | 71.30 | 100.00 | 83.86 | 93.00 |

Cada columna A, V o E en 1 cambia solo ese componente y conserva los otros dos de cada par. La cota marginal multiplica máximos que pueden pertenecer a pares distintos. Son diagnósticos matemáticos del lote, ajenos a un escenario de intervención.

## Sensibilidad

| Escenario | Comparables | Cambios de nivel | Cambios de posición | Spearman | Top 20 | Top 50 | Top 100 | Cambio abs. medio | Nuevos no evaluables |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| fisica_40_social_60 | 891 | 74 | 873 | 0.97776 | 17 | 40 | 85 | 3.007 | 0 |
| fisica_80_social_20 | 891 | 104 | 877 | 0.98625 | 18 | 46 | 91 | 3.007 | 0 |
| amenaza_nivel_95 | 891 | 14 | 818 | 0.99763 | 20 | 48 | 96 | 0.603 | 0 |
| umbrales_20_45_70 | 891 | 107 | 0 | 1.00000 | 20 | 50 | 100 | 0.000 | 0 |
| opcionales_exigidos | 891 | 0 | 0 | 1.00000 | 20 | 50 | 100 | 0.000 | 0 |
| exposicion_12_personas_150_m2 | 891 | 122 | 831 | 0.99090 | 16 | 39 | 82 | 5.008 | 0 |

Las métricas comparan pares evaluables en ambas ejecuciones. Spearman se calcula sobre los rangos de los puntajes con rangos medios en empates. Las coincidencias top K usan el desempate del contrato. El JSON incluye matrices de transición con filas de origen y columnas de destino, distribución del cambio firmado y métricas por amenaza.

| Escenario | Amenaza | Suben | Bajan | Δ mediana |
| --- | --- | ---: | ---: | ---: |
| fisica_40_social_60 | inundacion | 1 | 54 | -2.060 |
| fisica_40_social_60 | deslizamiento | 0 | 18 | -2.038 |
| fisica_40_social_60 | incendio_forestal | 0 | 1 | -0.998 |
| fisica_80_social_20 | inundacion | 60 | 3 | +2.060 |
| fisica_80_social_20 | deslizamiento | 35 | 1 | +2.038 |
| fisica_80_social_20 | incendio_forestal | 4 | 1 | +0.998 |
| amenaza_nivel_95 | inundacion | 7 | 2 | +0.289 |
| amenaza_nivel_95 | deslizamiento | 3 | 1 | +0.128 |
| amenaza_nivel_95 | incendio_forestal | 1 | 0 | +0.052 |
| umbrales_20_45_70 | inundacion | 70 | 0 | +0.000 |
| umbrales_20_45_70 | deslizamiento | 32 | 0 | +0.000 |
| umbrales_20_45_70 | incendio_forestal | 5 | 0 | +0.000 |
| opcionales_exigidos | inundacion | 0 | 0 | +0.000 |
| opcionales_exigidos | deslizamiento | 0 | 0 | +0.000 |
| opcionales_exigidos | incendio_forestal | 0 | 0 | +0.000 |
| exposicion_12_personas_150_m2 | inundacion | 0 | 79 | -4.721 |
| exposicion_12_personas_150_m2 | deslizamiento | 0 | 38 | -3.787 |
| exposicion_12_personas_150_m2 | incendio_forestal | 0 | 5 | -3.070 |

## Revisión conceptual

- La exposición residencial vale 0,125 con una persona y 0,25 con dos. En el lote, 128 pares tienen exposición hasta 0,25 y 172 saturan. La rampa prioriza volumen de exposición y reduce el índice de hogares pequeños aun con alta fragilidad. Conviene revisar ese efecto por separado en decisiones que protejan a personas con necesidades críticas.
- La exposición comercial crece hasta 120 m² con el área como aproximación de activos. Omite ocupación diurna, visitantes y valor de reposición. El uso mixto puede alcanzar exposición alta por cualquiera de las dos rampas. Comparar usos supone una escala común por decisión metodológica, sin equivalencia empírica entre personas y activos.
- En 254 de 887 inmuebles con población positiva coexisten varios subgrupos. El máximo es una cota inferior para la proporción de personas en su unión. Dos hogares con igual máximo pueden diferir en subgrupos coexistentes. Los conteos marginales del lote permiten cotas, pero carecen de intersecciones para reconstruir la unión.
- El motor usa un nivel por par. Si la cartografía incorporó distancias o pendiente, el modificador podría volver a ponderar evidencia correlacionada. Su peso del 20 % acota el efecto. La variante del 5 % mide sensibilidad y la verificación de fuentes queda pendiente.
- La coincidencia con la zona declarada puede cambiar el nivel usado sin cambiar la adscripción. Ante discrepancia se mantiene nivel declarado como respaldo, y las coincidencias de otra amenaza admiten pares secundarios. La falta de cartografía de nivel bajo y la incertidumbre de los cruces justifican mantener inspección independiente y confirmar casos en campo.

## Decisión y preparación para PLAN-001 y SIM-001

- Mantener v1 como baseline provisional. El resultado sin críticos es consistente con los productos observados. El diagnóstico muestra que los componentes máximos no necesariamente coexisten. Las pruebas sintéticas comprueban que v1 puede cruzar 75 con las tres estrategias.
- PLAN-001 puede usar el ranking y el nivel alto para priorización preliminar, junto con una cola independiente de inspección. Una meta de reducción porcentual de críticos parte de denominador cero en este lote. Cualquier meta alternativa requiere una decisión explícita.
- SIM-001 puede copiar características y reevaluar con el mismo snapshot, comparar el nivel por par y deduplicar por inmueble antes de sumar población. El motor admite cero confirmado de residentes o área según el uso. Para reubicación, el simulador requiere modelar la reducción de exposición en origen y la condición del destino conservando la identidad de beneficiarios.
- Las transiciones describen cambios del índice ante supuestos. Estimar impactos evitados requiere evidencia externa sobre eficacia, ocupación y exposición.
- Esta revisión amplía los informes; la configuración principal y el cálculo del índice conservan el comportamiento previo.
