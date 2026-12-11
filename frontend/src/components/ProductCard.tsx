import Link from "next/link";
import AddToCartButton from "./AddToCartButton";

export default function ProductCard({ product }: { product: any }) {
  const img = product.images?.[0]
    ? (product.images[0].startsWith("http") ? product.images[0] : product.images[0])
    : "/placeholder.svg";

  return (
    <div className="group bg-white rounded-xl border border-border overflow-hidden shadow-sm hover:shadow-lg transition">
      <Link href={`/products/${product.slug}`}>
        <div className="aspect-square bg-muted overflow-hidden">
          <img src={img} alt={product.name ? `${product.name} - Xaviour Beauty Store` : "Product image"} className="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
        </div>
      </Link>
      <div className="p-4">
        <Link href={`/products/${product.slug}`}>
          <h3 className="font-medium text-sm line-clamp-2 hover:text-brand">{product.name}</h3>
        </Link>
        <div className="flex items-center justify-between mt-2">
          <div>
            <span className="text-brand font-bold">₦{Number(product.price).toLocaleString()}</span>
            {product.originalPrice && product.originalPrice > product.price && (
              <span className="text-xs text-zinc-400 line-through ml-2">₦{Number(product.originalPrice).toLocaleString()}</span>
            )}
          </div>
          <AddToCartButton productId={product._id} />
        </div>
        {product.stockQuantity <= 0 && (
          <p className="text-xs text-red-500 mt-1">Out of stock</p>
        )}
      </div>
    </div>
  );
}