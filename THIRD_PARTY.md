# Сторонние ресурсы

Не включены: логотип Chess.com, шрифт Chess Sans, фигуры Neo, иконки Chess.com из дизайн-макета.

## Nunito
- Источник: https://github.com/google/fonts/tree/main/ofl/nunito
- Файл Nunito[wght].ttf переименован в docs/assets/nunito.ttf; содержит кириллицу.
- Vernon Adams, Cyreal, Jacques Le Bailly. SIL Open Font License 1.1, сохранена в docs/assets/Nunito-OFL.txt. Публичное и коммерческое использование разрешено.

## Фигуры Cburnett
- Автор Colin M. L. Burnett; источник: https://github.com/lichess-org/lila/tree/master/public/piece/cburnett
- wN.svg, wK.svg, bP.svg переименованы в wn.svg, wk.svg, bp.svg; остальные изменения не вносились.
- GPL version 2 or later. Исходные редактируемые SVG включены. Полный текст GPL-2.0 — docs/assets/Cburnett-GPL-2.0.txt; атрибуция — docs/assets/Lichess-COPYING.md.
- SVG лицензированы отдельно от кода сайта MIT.

## Карта мира
- Natural Earth low-resolution geometry (110m), public domain: https://www.naturalearthdata.com/about/terms-of-use/
- GeoJSON world.json из общедоступного набора https://github.com/johan/world.geo.json/blob/master/countries.geo.json (ISO3 ids). Без геолокации посетителя.
- ISO2→ISO3 соответствия из pycountry / ISO 3166; только фактические коды.

## Данные
- Chess.com Published Data API: https://www.chess.com/news/view/published-data-api
- Профили и PGN подгружаются посетителем, не входят в дистрибутив. Изображения профиля принадлежат их владельцам.

## Собственные иллюстрации
Цветные SVG-иконки боковой панели, шапка, гирлянда и доска созданы для этого сайта; код MIT. Составное `docs/assets/og-image.png` использует Nunito OFL и фигуру Cburnett; изображение распространяется на условиях GPL-2.0+ с включённым исходным SVG фигуры и текстом лицензии. Композиция и текст созданы для этого сайта.
