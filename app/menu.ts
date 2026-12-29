export const sample = [
  {
    name: "Burrata Caprese",
    details: "Heirloom tomato, basil oil, aged balsamic",
    price: 460,
    photo: "2",
  },
  {
    name: "Truffle Tagliatelle",
    details: "Fresh pasta, black truffle, Parmigiano",
    price: 690,
    photo: "1",
  },
  {
    name: "Margherita",
    details: "San Marzano tomato, mozzarella, basil",
    price: 540,
    photo: "0",
  },
  {
    name: "Tiramisù",
    details: "Espresso, mascarpone, dark cocoa",
    price: 340,
    photo: "3",
  },
].map((d, i) => ({ ...d, id: "house-" + i, rev: 0 }));
export type Dish = (typeof sample)[number];
