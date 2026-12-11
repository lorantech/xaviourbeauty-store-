import ProductCard from "@/components/ProductCard";

export default function CategoryProductGrid({ products }: { products: any[] }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
      {products.map((p) => <ProductCard key={p._id} product={p} />)}
    </div>
  );
}