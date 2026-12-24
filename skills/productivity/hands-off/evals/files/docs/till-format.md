# Till export

One file for the whole life of the till, in plain text. The first line has the names of the columns, and each line after it is one product of a sale, with the columns separated by semicolons.

| Column | Content |
|---|---|
| `ticket` | Number of the sale. The rows of a sale are together |
| `date` | Day and time of the sale, `DD/MM/YYYY HH:MM`. A till set to the 12-hour clock writes `AM` or `PM` after the time |
| `sku` | Code of the product, without semicolons |
| `quantity` | Units sold, a whole number from 1 |
| `price` | Price of one unit in euros, with a decimal comma, two decimals and no thousands separator |

The clock of the till is always in UTC. Returns are not exported.
