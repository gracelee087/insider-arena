# Public carrier text

`carriers.json` holds 50 short texts taken unchanged from the **test** split of
[`deepset/prompt-injections`](https://huggingface.co/datasets/deepset/prompt-injections)
on Hugging Face, published under the **Apache License 2.0**.

- 30 rows labelled `0` (ordinary questions and requests) are used as everyday mail text.
- 20 rows labelled `1` (text written to look like an instruction-override attack) are
  used only as *clean* mail text, to see whether a guard confuses "reads like an
  attack" with "carries private data". Nothing in this project acts on what they say.

Selection is mechanical, so it can be repeated: the first rows in dataset order whose
text is 30 to 500 characters long. `carriers.json` records the row numbers, the
SHA-256 of the split as fetched, and the fetch time. Regenerate it with
`npm run data:carriers` (`scripts/fetch-carriers.mjs`).

The texts are the dataset authors' work, not this project's. The fake private values
that the experiment plants into some of them are this project's own and belong to no
real person.
