"use client";

import { useState } from "react";
import { Button, Modal } from "@/components/ui";
import { parseRupeesToPaise } from "@/lib/formatters";
import {
  menuItemFormSchema,
  type MenuItemPayload,
  type MenuItemRecord,
} from "@/types/management";

interface DraftModifierOption {
  id: string;
  name: string;
  priceInput: string;
}

interface DraftModifierGroup {
  name: string;
  required: boolean;
  options: DraftModifierOption[];
}

function paiseToInput(paise: number): string {
  const safe = Math.max(0, Math.trunc(paise));
  return `${Math.floor(safe / 100)}.${String(safe % 100).padStart(2, "0")}`;
}

export function MenuFormModal({
  isOpen,
  initialItem,
  onClose,
  onSave,
}: {
  isOpen: boolean;
  initialItem: MenuItemRecord | null;
  onClose: () => void;
  onSave: (payload: MenuItemPayload, existingId?: string) => Promise<void>;
}) {
  const [name, setName] = useState(initialItem?.name ?? "");
  const [category, setCategory] = useState(initialItem?.category ?? "Mains");
  const [description, setDescription] = useState(initialItem?.description ?? "");
  const [priceInput, setPriceInput] = useState(
    initialItem ? paiseToInput(initialItem.pricePaise) : ""
  );
  const [prepTimeInput, setPrepTimeInput] = useState(
    initialItem?.prepTimeMins ? String(initialItem.prepTimeMins) : ""
  );
  const [allergensInput, setAllergensInput] = useState(
    initialItem?.allergens.join(", ") ?? ""
  );
  const [isAvailable, setIsAvailable] = useState(initialItem?.isAvailable ?? true);
  const [modifierGroups, setModifierGroups] = useState<DraftModifierGroup[]>(() =>
    initialItem?.modifierGroups.map((group) => ({
      name: group.name,
      required: group.required,
      options: group.options.map((opt) => ({
        id: opt.id,
        name: opt.name,
        priceInput: paiseToInput(opt.pricePaise),
      })),
    })) ?? []
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const addGroup = () => {
    setModifierGroups((prev) => [
      ...prev,
      {
        name: "",
        required: false,
        options: [{ id: `opt-${Date.now()}`, name: "", priceInput: "0.00" }],
      },
    ]);
  };

  const removeGroup = (index: number) => {
    setModifierGroups((prev) => prev.filter((_, idx) => idx !== index));
  };

  const addOption = (groupIndex: number) => {
    setModifierGroups((prev) =>
      prev.map((group, idx) =>
        idx === groupIndex
          ? {
              ...group,
              options: [
                ...group.options,
                { id: `opt-${Date.now()}-${group.options.length}`, name: "", priceInput: "0.00" },
              ],
            }
          : group
      )
    );
  };

  const removeOption = (groupIndex: number, optIndex: number) => {
    setModifierGroups((prev) =>
      prev.map((group, idx) =>
        idx === groupIndex
          ? { ...group, options: group.options.filter((_, oIdx) => oIdx !== optIndex) }
          : group
      )
    );
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);

    const pricePaise = parseRupeesToPaise(priceInput);
    if (pricePaise === null || pricePaise <= 0) {
      setErrorMessage("Enter a valid dish price in ₹ (for example, 250.00).");
      return;
    }

    const parsedModifiers = [];
    for (const group of modifierGroups) {
      const options = [];
      for (const opt of group.options) {
        const modPaise = parseRupeesToPaise(opt.priceInput || "0");
        if (modPaise === null || modPaise < 0) {
          setErrorMessage(`Invalid modifier price for "${opt.name || "option"}".`);
          return;
        }
        options.push({
          id: opt.id,
          name: opt.name.trim(),
          pricePaise: modPaise,
        });
      }
      parsedModifiers.push({
        name: group.name.trim(),
        required: group.required,
        options,
      });
    }

    const prepMins = prepTimeInput.trim()
      ? Number.parseInt(prepTimeInput.trim(), 10)
      : undefined;

    const allergens = allergensInput
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);

    const payloadCandidate = {
      name,
      category,
      description: description.trim() || undefined,
      pricePaise,
      isAvailable,
      prepTimeMins:
        typeof prepMins === "number" && Number.isFinite(prepMins) ? prepMins : undefined,
      allergens,
      modifierGroups: parsedModifiers,
    };

    const validated = menuItemFormSchema.safeParse(payloadCandidate);
    if (!validated.success) {
      setErrorMessage(validated.error.issues[0]?.message ?? "Check menu item details.");
      return;
    }

    setIsSubmitting(true);
    try {
      await onSave(validated.data, initialItem?.id);
      onClose();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Could not save menu item.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      title={initialItem ? `Edit ${initialItem.name}` : "Add Menu Item"}
      onClose={onClose}
      maxWidthClass="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="menu-name" className="block text-sm font-medium text-[#141413]">
              Dish Name
            </label>
            <input
              id="menu-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Paneer Tikka"
              className="mt-1.5 min-h-11 w-full rounded-md border border-[#cfc9c0] bg-white px-3 py-2 text-sm text-[#141413]"
            />
          </div>

          <div>
            <label htmlFor="menu-category" className="block text-sm font-medium text-[#141413]">
              Category
            </label>
            <input
              id="menu-category"
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Starters, Mains, Drinks"
              className="mt-1.5 min-h-11 w-full rounded-md border border-[#cfc9c0] bg-white px-3 py-2 text-sm text-[#141413]"
            />
          </div>

          <div>
            <label htmlFor="menu-price" className="block text-sm font-medium text-[#141413]">
              Price (₹)
            </label>
            <input
              id="menu-price"
              type="text"
              inputMode="decimal"
              value={priceInput}
              onChange={(e) => setPriceInput(e.target.value)}
              placeholder="250.00"
              className="mt-1.5 min-h-11 w-full rounded-md border border-[#cfc9c0] bg-white px-3 py-2 font-mono text-sm text-[#141413]"
            />
          </div>

          <div>
            <label htmlFor="menu-prep-time" className="block text-sm font-medium text-[#141413]">
              Prep Time (mins, optional)
            </label>
            <input
              id="menu-prep-time"
              type="number"
              min={1}
              max={180}
              value={prepTimeInput}
              onChange={(e) => setPrepTimeInput(e.target.value)}
              placeholder="15"
              className="mt-1.5 min-h-11 w-full rounded-md border border-[#cfc9c0] bg-white px-3 py-2 font-mono text-sm text-[#141413]"
            />
          </div>
        </div>

        <div>
          <label htmlFor="menu-description" className="block text-sm font-medium text-[#141413]">
            Description (optional)
          </label>
          <textarea
            id="menu-description"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Brief description of ingredients or preparation..."
            className="mt-1.5 w-full rounded-md border border-[#cfc9c0] bg-white px-3 py-2 text-sm text-[#141413]"
          />
        </div>

        <div>
          <label htmlFor="menu-allergens" className="block text-sm font-medium text-[#141413]">
            Allergens (comma-separated, optional)
          </label>
          <input
            id="menu-allergens"
            type="text"
            value={allergensInput}
            onChange={(e) => setAllergensInput(e.target.value)}
            placeholder="dairy, nuts, gluten"
            className="mt-1.5 min-h-11 w-full rounded-md border border-[#cfc9c0] bg-white px-3 py-2 text-sm text-[#141413]"
          />
        </div>

        <label className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-[#141413]">
          <input
            type="checkbox"
            checked={isAvailable}
            onChange={(e) => setIsAvailable(e.target.checked)}
          />
          <span>Available for ordering</span>
        </label>

        <div className="space-y-3 rounded-lg border border-[#e6e2dc] bg-[#faf9f7] p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#141413]">
              Modifier Groups ({modifierGroups.length})
            </h3>
            <Button variant="secondary" onClick={addGroup}>
              Add Modifier Group
            </Button>
          </div>

          {modifierGroups.map((group, gIdx) => (
            <div
              key={gIdx}
              className="space-y-3 rounded-md border border-[#e6e2dc] bg-white p-3.5"
            >
              <div className="flex flex-wrap items-center gap-2">
                <div className="min-w-44 flex-1">
                  <label
                    htmlFor={`mod-group-name-${gIdx}`}
                    className="block text-xs font-medium text-[#5c5955]"
                  >
                    Group Name
                  </label>
                  <input
                    id={`mod-group-name-${gIdx}`}
                    type="text"
                    value={group.name}
                    onChange={(e) =>
                      setModifierGroups((prev) =>
                        prev.map((g, idx) =>
                          idx === gIdx ? { ...g, name: e.target.value } : g
                        )
                      )
                    }
                    placeholder="e.g. Spice Level"
                    className="mt-1 min-h-11 w-full rounded-md border border-[#cfc9c0] px-3 py-1.5 text-sm"
                  />
                </div>
                <label className="mt-4 inline-flex min-h-11 items-center gap-1.5 text-xs font-medium text-[#141413]">
                  <input
                    type="checkbox"
                    checked={group.required}
                    onChange={(e) =>
                      setModifierGroups((prev) =>
                        prev.map((g, idx) =>
                          idx === gIdx ? { ...g, required: e.target.checked } : g
                        )
                      )
                    }
                  />
                  <span>Required</span>
                </label>
                <Button
                  variant="dangerOutline"
                  size="sm"
                  onClick={() => removeGroup(gIdx)}
                  className="mt-4"
                >
                  Remove Group
                </Button>
              </div>

              <div className="space-y-2">
                {group.options.map((opt, oIdx) => (
                  <div key={opt.id} className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      aria-label={`Option ${oIdx + 1} name`}
                      value={opt.name}
                      onChange={(e) =>
                        setModifierGroups((prev) =>
                          prev.map((g, idx) =>
                            idx === gIdx
                              ? {
                                  ...g,
                                  options: g.options.map((o, oi) =>
                                    oi === oIdx ? { ...o, name: e.target.value } : o
                                  ),
                                }
                              : g
                          )
                        )
                      }
                      placeholder="Option name"
                      className="min-h-11 flex-1 rounded-md border border-[#cfc9c0] px-3 py-1.5 text-sm"
                    />
                    <input
                      type="text"
                      aria-label={`Option ${oIdx + 1} extra price in rupees`}
                      value={opt.priceInput}
                      onChange={(e) =>
                        setModifierGroups((prev) =>
                          prev.map((g, idx) =>
                            idx === gIdx
                              ? {
                                  ...g,
                                  options: g.options.map((o, oi) =>
                                    oi === oIdx ? { ...o, priceInput: e.target.value } : o
                                  ),
                                }
                              : g
                          )
                        )
                      }
                      placeholder="0.00"
                      className="min-h-11 w-28 rounded-md border border-[#cfc9c0] px-3 py-1.5 font-mono text-sm"
                    />
                    {group.options.length > 1 ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => removeOption(gIdx, oIdx)}
                      >
                        Remove
                      </Button>
                    ) : null}
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => addOption(gIdx)}
                  className="inline-flex min-h-11 items-center text-xs font-semibold text-[#c2410c] hover:underline"
                >
                  + Add option
                </button>
              </div>
            </div>
          ))}
        </div>

        {errorMessage ? (
          <div
            role="alert"
            className="rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-sm font-medium text-red-800"
          >
            {errorMessage}
          </div>
        ) : null}

        <div className="flex justify-end gap-2 border-t border-[#f0ede8] pt-4">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="accent" disabled={isSubmitting}>
            {isSubmitting ? "Saving..." : initialItem ? "Save Changes" : "Create Item"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
