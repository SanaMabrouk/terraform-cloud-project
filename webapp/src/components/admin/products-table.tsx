"use client";

import {
  Button,
  Chip,
  Input,
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
  Tooltip,
} from "@nextui-org/react";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { EditIcon, SearchIcon, TrashIcon } from "@/components/icons";
import { PhoneVisual } from "@/components/store/phone-visual";
import { formatPrice, isOnSale, type Phone } from "@/lib/types";

export function ProductsTable({ phones }: { phones: Phone[] }) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [toDelete, setToDelete] = useState<Phone | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q
      ? phones.filter((p) => `${p.brand} ${p.model} ${p.color}`.toLowerCase().includes(q))
      : phones;
  }, [phones, search]);

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    setError(null);
    try {
      const res = await fetch(`/api/phones/${toDelete.id}`, { method: "DELETE" });
      if (res.status === 401) {
        router.replace("/admin/login");
        return;
      }
      if (!res.ok && res.status !== 404) {
        const body = await res.json().catch(() => ({}));
        setError(body.error ?? `Delete failed (HTTP ${res.status})`);
        return;
      }
      setToDelete(null);
      router.refresh(); // reload the list from the server
    } catch {
      setError("Network error, please retry");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <Input
        aria-label="Search products"
        placeholder="Search by brand, model or colour"
        value={search}
        onValueChange={setSearch}
        className="max-w-sm"
        startContent={<SearchIcon className="h-4 w-4 text-default-400" />}
      />
      <Table aria-label="Products" removeWrapper className="rounded-large border border-default-200">
        <TableHeader>
          <TableColumn>PRODUCT</TableColumn>
          <TableColumn>COLOUR</TableColumn>
          <TableColumn>STORAGE</TableColumn>
          <TableColumn>PRICE</TableColumn>
          <TableColumn>STOCK</TableColumn>
          <TableColumn>UPDATED</TableColumn>
          <TableColumn align="end">ACTIONS</TableColumn>
        </TableHeader>
        <TableBody emptyContent="No product matches your search.">
          {rows.map((p) => (
            <TableRow key={p.id}>
              <TableCell>
                <div className="flex items-center gap-3">
                  <div className="w-10 shrink-0">
                    <PhoneVisual color={p.color} imageUrl={p.imageUrl} label={`${p.brand} ${p.model}`} className="h-10" />
                  </div>
                  <div className="flex flex-col">
                    <span className="font-medium">{p.model}</span>
                    <span className="text-tiny text-default-500">{p.brand} · #{p.id}</span>
                  </div>
                </div>
              </TableCell>
              <TableCell>{p.color}</TableCell>
              <TableCell>{p.storageGb} GB</TableCell>
              <TableCell>
                <div className="flex flex-col">
                  <span className={isOnSale(p) ? "font-semibold text-danger" : "font-semibold"}>{formatPrice(p.price)}</span>
                  {isOnSale(p) && <span className="text-tiny text-default-400 line-through">{formatPrice(p.compareAtPrice!)}</span>}
                </div>
              </TableCell>
              <TableCell>
                <Chip size="sm" variant="flat" color={p.stock === 0 ? "danger" : p.stock <= 3 ? "warning" : "success"}>
                  {p.stock}
                </Chip>
              </TableCell>
              <TableCell className="text-tiny text-default-500">{new Date(p.updatedAt).toLocaleString("en-GB")}</TableCell>
              <TableCell>
                <div className="flex justify-end gap-1">
                  <Tooltip content="Edit">
                    <Button as={NextLink} href={`/admin/products/${p.id}/edit`} isIconOnly size="sm" variant="light" aria-label={`Edit ${p.brand} ${p.model}`}>
                      <EditIcon />
                    </Button>
                  </Tooltip>
                  <Tooltip content="Delete" color="danger">
                    <Button isIconOnly size="sm" variant="light" color="danger" aria-label={`Delete ${p.brand} ${p.model}`} onPress={() => setToDelete(p)}>
                      <TrashIcon />
                    </Button>
                  </Tooltip>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <Modal isOpen={toDelete !== null} onOpenChange={(open) => !open && !deleting && setToDelete(null)}>
        <ModalContent>
          <ModalHeader>Delete this product?</ModalHeader>
          <ModalBody>
            <p>
              <strong>{toDelete?.brand} {toDelete?.model}</strong> will be removed from the catalog. This cannot be undone.
            </p>
            {error && <p role="alert" className="text-small text-danger">{error}</p>}
          </ModalBody>
          <ModalFooter>
            <Button variant="light" onPress={() => setToDelete(null)} isDisabled={deleting}>Cancel</Button>
            <Button color="danger" onPress={confirmDelete} isLoading={deleting}>Delete</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </>
  );
}
