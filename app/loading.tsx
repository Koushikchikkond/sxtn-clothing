import { LoaderThree } from "@/components/ui/loader";

export default function GlobalLoading() {
  return (
    <div className="min-h-[70vh] w-full flex items-center justify-center bg-black/95">
      <LoaderThree />
    </div>
  );
}
