import type { Crop } from "./crop.model.ts";

const loadCropFakeData = async (): Promise<Crop[]> => {
    return cropFakeData;
}
export default loadCropFakeData;

const cropFakeData: Crop[] = [
    {
    name: "Himsagar Mango",
    category: "Fruit",
    image: "https://images.unsplash.com/photo-1553279768-865429fa0078",
    season: "May to July",
    description: "Fresh and sweet Himsagar mango from Rajshahi.",
    isActive: true,
    createdAt: new Date(),
  },
  {
    name: "Langra Mango",
    category: "Fruit",
    image: "https://images.unsplash.com/photo-1553279768-865429fa0078",
    season: "June to August",
    description: "Juicy and delicious Langra mango.",
    isActive: true,
    createdAt: new Date(),
  },
  {
    name: "Fresh Lychee",
    category: "Fruit",
    image: "https://images.unsplash.com/photo-1582655299221-2b6bff9a1a5d",
    season: "May to June",
    description: "Fresh seasonal lychee from local farmers.",
    isActive: true,
    createdAt: new Date(),
  },
  {
    name: "Potato",
    category: "Vegetable",
    image: "https://images.unsplash.com/photo-1518977676601-b53f82aba655",
    season: "December to March",
    description: "Fresh farm-grown potatoes.",
    isActive: true,
    createdAt: new Date(),
  },
  {
    name: "Tomato",
    category: "Vegetable",
    image: "https://images.unsplash.com/photo-1546094096-0df4bcaaa337",
    season: "November to March",
    description: "Fresh red tomatoes from local farms.",
    isActive: true,
    createdAt: new Date(),
  },
  {
    name: "Chinigura Rice",
    category: "Rice & Grain",
    image: "https://images.unsplash.com/photo-1586201375761-83865001e31c",
    season: "November to January",
    description: "Premium aromatic Chinigura rice.",
    isActive: true,
    createdAt: new Date(),
  },
  {
    name: "Sundarbans Honey",
    category: "Honey & Dairy",
    image: "https://images.unsplash.com/photo-1587049352851-8d4e89133924",
    season: "March to June",
    description: "Natural honey collected from the Sundarbans.",
    isActive: true,
    createdAt: new Date(),
  },
  {
  name: "Fresh Rui Fish",
  category: "Fish",
  image: "https://images.unsplash.com/photo-1510130387422-82bed34b37e9",
  season: "Year-round",
  description: "Fresh and locally sourced Rui fish.",
  isActive: true,
  createdAt: new Date(),
},
{
  name: "Turmeric",
  category: "Spice",
  image: "https://images.unsplash.com/photo-1615485500704-8e990f9900f5",
  season: "January to March",
  description: "Quality farm-grown turmeric.",
  isActive: true,
  createdAt: new Date(),
},
    ]