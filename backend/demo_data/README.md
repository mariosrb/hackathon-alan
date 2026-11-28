# Demo data

`hupa_t1d.csv`: one person with type 1 diabetes (subject HUPA0007P, about 13 days, 5-min CGM from a
FreeStyle Libre 2, logged carbs in grams and bolus insulin in units), used by the replay mode.

Source: HUPA-UCM Diabetes Dataset, Hidalgo, J. I. et al., Mendeley Data, V1,
doi:10.17632/3hbcscwz44.1, licensed CC BY 4.0. Carbs were converted from 10 g servings to grams.

The friend's private data is never stored here: replay `source="friend"` reads
`data/private/cgm_from_pdf.csv`, which git ignores.
