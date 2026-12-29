import React, { useState, useEffect } from 'react';
import {
  Package,
  Plus,
  Search,
  Tag,
  Percent,
  Layers,
  Car,
  AlertTriangle,
  CheckCircle2,
  X,
  Boxes,
  Edit2,
  Trash2,
  Check,
  RotateCcw,
  Palette,
} from 'lucide-react';
import {
  api,
  ProductItem,
  ProductCategory,
  Brand,
  UnitOfMeasure,
  TaxConfiguration,
  VehicleColor,
} from '../../api/client';
import { usePermissions } from '../../authz/usePermissions';
import { useModal } from '../../context/ModalContext';
import { formatApiError } from '../../utils/error';
import { ModalErrorAlert } from '../../components/ModalErrorAlert';

export const ProductsPage: React.FC = () => {
  const emptySpecs = { modelYear: '', powertrain: '', newOrUsed: 'NEW', fuelEnergyType: '', drivingRangeKm: '' };
  const [specs, setSpecs] = useState(emptySpecs);
  const specsPayload = () => ({ ...specs, modelYear: specs.modelYear ? Number(specs.modelYear) : undefined, drivingRangeKm: specs.drivingRangeKm ? Number(specs.drivingRangeKm) : undefined });
  const specFields = (
    <div
      style={{
        padding: '1.1rem',
        background: 'var(--bg-secondary)',
        borderRadius: 'var(--radius-md)',
        border: '1px solid var(--border-color)',
        marginBottom: '1rem',
      }}
    >
      <div
        style={{
          fontSize: '0.85rem',
          fontWeight: 700,
          color: 'var(--text-primary)',
          marginBottom: '0.85rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
        }}
      >
        <Car size={16} color="var(--accent-cyan)" />
        <span>Vehicle Specifications &amp; Powertrain</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem' }}>
        <div className="form-group" style={{ margin: 0 }}>
          <label className="form-label">Model Year</label>
          <input
            className="input-field"
            type="number"
            placeholder="e.g. 2026"
            min={1990}
            max={2035}
            value={specs.modelYear}
            onChange={(e) => setSpecs({ ...specs, modelYear: e.target.value })}
          />
        </div>
        <div className="form-group" style={{ margin: 0 }}>
          <label className="form-label">Powertrain</label>
          <select
            className="select-field"
            value={specs.powertrain}
            onChange={(e) => setSpecs({ ...specs, powertrain: e.target.value })}
          >
            <option value="">Select Powertrain</option>
            <option value="BEV">BEV (Battery Electric)</option>
            <option value="PHEV">PHEV (Plug-in Hybrid)</option>
            <option value="HEV">HEV (Hybrid Electric)</option>
            <option value="ICE">ICE (Internal Combustion)</option>
          </select>
        </div>
        <div className="form-group" style={{ margin: 0 }}>
          <label className="form-label">Condition (New / Used)</label>
          <select
            className="select-field"
            value={specs.newOrUsed}
            onChange={(e) => setSpecs({ ...specs, newOrUsed: e.target.value })}
          >
            <option value="NEW">Brand New</option>
            <option value="USED">Pre-Owned / Used</option>
          </select>
        </div>
        <div className="form-group" style={{ margin: 0 }}>
          <label className="form-label">Fuel / Energy Type</label>
          <select
            className="select-field"
            value={specs.fuelEnergyType}
            onChange={(e) => setSpecs({ ...specs, fuelEnergyType: e.target.value })}
          >
            <option value="">Select Fuel/Energy</option>
            <option value="ELECTRIC">Electric</option>
            <option value="PETROL">Petrol</option>
            <option value="DIESEL">Diesel</option>
            <option value="HYBRID">Hybrid</option>
            <option value="OTHER">Other</option>
          </select>
        </div>
        <div className="form-group" style={{ margin: 0 }}>
          <label className="form-label">Driving Range (km)</label>
          <input
            className="input-field"
            type="number"
            placeholder="e.g. 400"
            min={0}
            value={specs.drivingRangeKm}
            onChange={(e) => setSpecs({ ...specs, drivingRangeKm: e.target.value })}
          />
        </div>
      </div>
    </div>
  );
  const { showConfirm, showAlert } = useModal();
  const { can } = usePermissions();
  const canCreateProduct = can('PRODUCTS_CREATE');
  const canEditProduct = can('PRODUCTS_EDIT') || can('PRODUCTS_CREATE');
  const canManageCategories = can('PRODUCTS_CATEGORIES_MANAGE');
  const [items, setItems] = useState<ProductItem[]>([]);
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [uoms, setUoms] = useState<UnitOfMeasure[]>([]);
  const [taxConfigs, setTaxConfigs] = useState<TaxConfiguration[]>([]);
  const [colors, setColors] = useState<VehicleColor[]>([]);
  const [loading, setLoading] = useState(false);

  // Filters
  const [search, setSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState<string>('ALL');
  const [selectedBrand, setSelectedBrand] = useState<string>('ALL');

  // Modals & Reference Data Management
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductItem | null>(null);
  const [editFormData, setEditFormData] = useState({
    itemCode: '',
    itemName: '',
    itemType: 'VEHICLE',
    categoryId: '' as string | number,
    brandId: '' as string | number,
    model: '',
    uomId: '' as string | number,
    sellingPrice: '',
    taxConfigId: '' as string | number,
    reorderLevel: '5',
    weightKg: '',
    colour: '',
    engineCapacityCc: '',
    batteryPowerKwh: '',
  });
  const [editProductError, setEditProductError] = useState<string | null>(null);
  const [editProductSubmitting, setEditProductSubmitting] = useState(false);

  // Category Management State
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [editingCatId, setEditingCatId] = useState<number | null>(null);
  const [editingCatName, setEditingCatName] = useState('');
  const [catActionError, setCatActionError] = useState<string | null>(null);
  const [catSaving, setCatSaving] = useState(false);

  // Brand Management State
  const [isBrandModalOpen, setIsBrandModalOpen] = useState(false);
  const [newBrandName, setNewBrandName] = useState('');
  const [editingBrandId, setEditingBrandId] = useState<number | null>(null);
  const [editingBrandName, setEditingBrandName] = useState('');
  const [brandActionError, setBrandActionError] = useState<string | null>(null);
  const [brandSaving, setBrandSaving] = useState(false);

  // Color Management State
  const [isColorModalOpen, setIsColorModalOpen] = useState(false);
  const [newColorName, setNewColorName] = useState('');
  const [newColorHex, setNewColorHex] = useState('#DC2626');
  const [editingColorId, setEditingColorId] = useState<number | null>(null);
  const [editingColorName, setEditingColorName] = useState('');
  const [editingColorHex, setEditingColorHex] = useState('#000000');
  const [colorActionError, setColorActionError] = useState<string | null>(null);
  const [colorSaving, setColorSaving] = useState(false);

  // Tax Rate Management State
  const [isTaxModalOpen, setIsTaxModalOpen] = useState(false);
  const [newTaxName, setNewTaxName] = useState('');
  const [newTaxRate, setNewTaxRate] = useState('0');
  const [newTaxType, setNewTaxType] = useState<'VAT' | 'EXCISE' | 'WHT'>('VAT');
  const [newTaxCustomerType, setNewTaxCustomerType] = useState('ALL');
  const [newTaxVehicleType, setNewTaxVehicleType] = useState('ALL');
  const [newTaxDescription, setNewTaxDescription] = useState('');
  const [editingTaxId, setEditingTaxId] = useState<number | null>(null);
  const [editingTaxName, setEditingTaxName] = useState('');
  const [editingTaxRate, setEditingTaxRate] = useState('0');
  const [editingTaxType, setEditingTaxType] = useState<'VAT' | 'EXCISE' | 'WHT'>('VAT');
  const [taxActionError, setTaxActionError] = useState<string | null>(null);
  const [taxSaving, setTaxSaving] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    itemCode: '',
    itemName: '',
    itemType: 'VEHICLE',
    categoryId: '' as string | number,
    brandId: '' as string | number,
    model: '',
    uomId: '' as string | number,
    sellingPrice: '',
    taxConfigId: '' as string | number,
    reorderLevel: '5',
    weightKg: '',
    colour: '',
    engineCapacityCc: '',
    batteryPowerKwh: '',
  });

  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const fetchReferenceData = async () => {
    try {
      const [cats, brs, uomList, taxes, colList] = await Promise.all([
        api.getCategories(),
        api.getBrands(),
        api.getUoms(),
        api.getTaxConfigs(),
        api.getColors().catch(() => []),
      ]);
      setCategories(cats);
      setBrands(brs);
      setUoms(uomList);
      setTaxConfigs(taxes);
      setColors(colList);
    } catch (err) {
      console.error('Failed to load reference data:', err);
    }
  };

  const fetchItems = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (selectedCat !== 'ALL') params.categoryId = Number(selectedCat);
      if (selectedBrand !== 'ALL') params.brandId = Number(selectedBrand);
      if (search.trim()) params.search = search.trim();

      const res = await api.getItems(params);
      setItems(res.items);
    } catch (err) {
      console.error('Failed to load items:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReferenceData();
  }, []);

  useEffect(() => {
    fetchItems();
  }, [selectedCat, selectedBrand, search]);

  const handleOpenCreate = async () => {
    setSpecs(emptySpecs);
    if (!canCreateProduct) return;
    let currentTaxes = taxConfigs;
    let currentCats = categories;
    let currentBrands = brands;
    let currentUoms = uoms;

    try {
      const [cats, brs, uomList, taxes, colList] = await Promise.all([
        api.getCategories(),
        api.getBrands(),
        api.getUoms(),
        api.getTaxConfigs(),
        api.getColors().catch(() => []),
      ]);
      setCategories(cats);
      setBrands(brs);
      setUoms(uomList);
      setTaxConfigs(taxes);
      setColors(colList);
      currentTaxes = taxes;
      currentCats = cats;
      currentBrands = brs;
      currentUoms = uomList;
    } catch (e) {
      console.error('Failed refreshing reference data on open:', e);
    }

    setFormData({
      itemCode: '',
      itemName: '',
      itemType: 'VEHICLE',
      categoryId: currentCats[0]?.categoryId || '',
      brandId: currentBrands[0]?.brandId || '',
      model: '',
      colour: '',
      engineCapacityCc: '',
      batteryPowerKwh: '',
      uomId: currentUoms[0]?.uomId || '',
      sellingPrice: '',
      taxConfigId: currentTaxes[0]?.taxConfigId || '',
      reorderLevel: '5',
      weightKg: '',
    });
    setFormError(null);
    setIsCreateOpen(true);
  };

  const handleCreateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canCreateProduct) return;
    setFormError(null);

    const isFinishedVehicle = formData.itemType === 'VEHICLE';
    const rawPrice = formData.sellingPrice.trim();
    const price = rawPrice === '' ? 0 : parseFloat(rawPrice);
    if (isFinishedVehicle && (isNaN(price) || price <= 0)) {
      setFormError('Selling price must be a valid number greater than 0 for Finished Vehicles');
      return;
    }
    if (!isFinishedVehicle && (isNaN(price) || price < 0)) {
      setFormError('Selling price must be 0 or greater');
      return;
    }

    setSubmitting(true);
    try {
      await api.createItem({
        ...specsPayload(),
        itemCode: formData.itemCode.trim().toUpperCase(),
        itemName: formData.itemName.trim(),
        itemType: formData.itemType,
        categoryId: Number(formData.categoryId),
        brandId: formData.brandId ? Number(formData.brandId) : undefined,
        model: formData.model.trim() || undefined,
        uomId: Number(formData.uomId),
        sellingPrice: price,
        taxConfigId: formData.taxConfigId ? Number(formData.taxConfigId) : undefined,
        reorderLevel: Number(formData.reorderLevel) || 0,
        weightKg: formData.weightKg ? Number(formData.weightKg) : undefined,
        colour: formData.colour.trim() || undefined,
        engineCapacityCc: formData.engineCapacityCc.trim() || undefined,
        batteryPowerKwh: formData.batteryPowerKwh ? Number(formData.batteryPowerKwh) : undefined,
      });
      setIsCreateOpen(false);
      fetchItems();
    } catch (err: any) {
      setFormError(formatApiError(err, 'Failed to create product item'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenEditProduct = (item: ProductItem) => {
    setSpecs({ modelYear: String(item.modelYear ?? ''), powertrain: item.powertrain || '', newOrUsed: item.newOrUsed || 'NEW', fuelEnergyType: item.fuelEnergyType || '', drivingRangeKm: String(item.drivingRangeKm ?? '') });
    api.getColors().then(setColors).catch(() => {});
    setEditingProduct(item);
    setEditFormData({
      itemCode: item.itemCode,
      itemName: item.itemName,
      itemType: item.itemType || 'VEHICLE',
      categoryId: item.categoryId || (item.category?.categoryId ?? ''),
      brandId: item.brandId || (item.brand?.brandId ?? ''),
      model: item.model || '',
      uomId: item.uomId || (item.uom?.uomId ?? ''),
      sellingPrice: String(item.sellingPrice ?? ''),
      taxConfigId: item.taxConfigId || (item.taxConfig?.taxConfigId ?? ''),
      reorderLevel: String(item.reorderLevel ?? '5'),
      weightKg: item.weightKg !== undefined && item.weightKg !== null ? String(item.weightKg) : '',
      colour: item.colour || '',
      engineCapacityCc: item.engineCapacityCc || '',
      batteryPowerKwh: item.batteryPowerKwh !== undefined && item.batteryPowerKwh !== null ? String(item.batteryPowerKwh) : '',
    });
    setEditProductError(null);
  };

  const handleUpdateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    setEditProductError(null);

    const isFinishedVehicle = editFormData.itemType === 'VEHICLE';
    const rawPrice = editFormData.sellingPrice.trim();
    const price = rawPrice === '' ? 0 : parseFloat(rawPrice);
    if (isFinishedVehicle && (isNaN(price) || price <= 0)) {
      setEditProductError('Selling price must be a valid positive number for Finished Vehicles');
      return;
    }
    if (!isFinishedVehicle && (isNaN(price) || price < 0)) {
      setEditProductError('Selling price must be 0 or greater');
      return;
    }

    setEditProductSubmitting(true);
    try {
      await api.updateItem(editingProduct.itemId, {
        ...specsPayload(),
        itemCode: editFormData.itemCode.trim().toUpperCase(),
        itemName: editFormData.itemName.trim(),
        itemType: editFormData.itemType,
        categoryId: Number(editFormData.categoryId),
        brandId: editFormData.brandId ? Number(editFormData.brandId) : undefined,
        model: editFormData.model.trim() || undefined,
        uomId: Number(editFormData.uomId),
        sellingPrice: price,
        taxConfigId: editFormData.taxConfigId ? Number(editFormData.taxConfigId) : undefined,
        reorderLevel: Number(editFormData.reorderLevel) || 0,
        weightKg: editFormData.weightKg ? Number(editFormData.weightKg) : undefined,
        colour: editFormData.colour.trim() || undefined,
        engineCapacityCc: editFormData.engineCapacityCc.trim() || undefined,
        batteryPowerKwh: editFormData.batteryPowerKwh ? Number(editFormData.batteryPowerKwh) : undefined,
      });
      setEditingProduct(null);
      await fetchItems();
    } catch (err: any) {
      setEditProductError(formatApiError(err, 'Failed to update product item'));
    } finally {
      setEditProductSubmitting(false);
    }
  };

  // --- Category CRUD Handlers ---
  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageCategories) return;
    if (!newCatName.trim()) return;
    setCatSaving(true);
    setCatActionError(null);
    try {
      await api.createCategory(newCatName.trim().toUpperCase());
      setNewCatName('');
      await fetchReferenceData();
      await fetchItems();
    } catch (err: any) {
      setCatActionError(formatApiError(err, 'Failed to create category'));
    } finally {
      setCatSaving(false);
    }
  };

  const handleStartEditCategory = (cat: ProductCategory) => {
    setEditingCatId(cat.categoryId);
    setEditingCatName(cat.categoryName);
    setCatActionError(null);
  };

  const handleCancelEditCategory = () => {
    setEditingCatId(null);
    setEditingCatName('');
    setCatActionError(null);
  };

  const handleSaveEditCategory = async (id: number) => {
    if (!editingCatName.trim()) return;
    setCatSaving(true);
    setCatActionError(null);
    try {
      await api.updateCategory(id, editingCatName.trim().toUpperCase());
      setEditingCatId(null);
      setEditingCatName('');
      await fetchReferenceData();
      await fetchItems();
    } catch (err: any) {
      setCatActionError(formatApiError(err, 'Failed to update category'));
    } finally {
      setCatSaving(false);
    }
  };

  const handleDeleteCategory = async (cat: ProductCategory) => {
    const confirmed = await showConfirm({
      title: 'Delete Product Category',
      message: `Are you sure you want to delete category "${cat.categoryName}"? Existing product associations must be cleared first.`,
      confirmText: 'Delete Category',
      variant: 'danger',
    });
    if (!confirmed) return;
    setCatActionError(null);
    try {
      await api.deleteCategory(cat.categoryId);
      await fetchReferenceData();
      await fetchItems();
    } catch (err: any) {
      setCatActionError(formatApiError(err, 'Failed to delete category'));
    }
  };

  // --- Brand CRUD Handlers ---
  const handleCreateBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageCategories) return;
    if (!newBrandName.trim()) return;
    setBrandSaving(true);
    setBrandActionError(null);
    try {
      await api.createBrand(newBrandName.trim());
      setNewBrandName('');
      await fetchReferenceData();
      await fetchItems();
    } catch (err: any) {
      setBrandActionError(formatApiError(err, 'Failed to create brand'));
    } finally {
      setBrandSaving(false);
    }
  };

  const handleStartEditBrand = (brand: Brand) => {
    setEditingBrandId(brand.brandId);
    setEditingBrandName(brand.brandName);
    setBrandActionError(null);
  };

  const handleCancelEditBrand = () => {
    setEditingBrandId(null);
    setEditingBrandName('');
    setBrandActionError(null);
  };

  const handleSaveEditBrand = async (id: number) => {
    if (!editingBrandName.trim()) return;
    setBrandSaving(true);
    setBrandActionError(null);
    try {
      await api.updateBrand(id, editingBrandName.trim());
      setEditingBrandId(null);
      setEditingBrandName('');
      await fetchReferenceData();
      await fetchItems();
    } catch (err: any) {
      setBrandActionError(formatApiError(err, 'Failed to update brand'));
    } finally {
      setBrandSaving(false);
    }
  };

  const handleDeleteBrand = async (brand: Brand) => {
    const confirmed = await showConfirm({
      title: 'Delete Brand',
      message: `Are you sure you want to delete brand "${brand.brandName}"?`,
      confirmText: 'Delete Brand',
      variant: 'danger',
    });
    if (!confirmed) return;
    setBrandActionError(null);
    try {
      await api.deleteBrand(brand.brandId);
      await fetchReferenceData();
      await fetchItems();
    } catch (err: any) {
      setBrandActionError(formatApiError(err, 'Failed to delete brand'));
    }
  };

  // --- Color CRUD Handlers ---
  const handleOpenColorModal = async () => {
    setIsColorModalOpen(true);
    setColorActionError(null);
    try {
      const colList = await api.getColors();
      setColors(colList);
    } catch (e: any) {
      console.error('Failed refreshing colors on open:', e);
    }
  };

  const handleCreateColor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageCategories) return;
    if (!newColorName.trim()) return;
    setColorSaving(true);
    setColorActionError(null);
    try {
      await api.createColor(newColorName.trim(), newColorHex);
      setNewColorName('');
      setNewColorHex('#DC2626');
      const colList = await api.getColors();
      setColors(colList);
    } catch (err: any) {
      setColorActionError(formatApiError(err, 'Failed to create vehicle color'));
    } finally {
      setColorSaving(false);
    }
  };

  const handleStartEditColor = (color: VehicleColor) => {
    setEditingColorId(color.colorId);
    setEditingColorName(color.colorName);
    setEditingColorHex(color.hexCode || '#000000');
    setColorActionError(null);
  };

  const handleCancelEditColor = () => {
    setEditingColorId(null);
    setEditingColorName('');
    setEditingColorHex('#000000');
    setColorActionError(null);
  };

  const handleSaveEditColor = async (id: number) => {
    if (!editingColorName.trim()) return;
    setColorSaving(true);
    setColorActionError(null);
    try {
      await api.updateColor(id, editingColorName.trim(), editingColorHex);
      setEditingColorId(null);
      setEditingColorName('');
      setEditingColorHex('#000000');
      const colList = await api.getColors();
      setColors(colList);
    } catch (err: any) {
      setColorActionError(formatApiError(err, 'Failed to update vehicle color'));
    } finally {
      setColorSaving(false);
    }
  };

  const handleDeleteColor = async (color: VehicleColor) => {
    const confirmed = await showConfirm({
      title: 'Delete Vehicle Color',
      message: `Are you sure you want to delete color "${color.colorName}"?`,
      confirmText: 'Delete Color',
      variant: 'danger',
    });
    if (!confirmed) return;
    setColorActionError(null);
    try {
      await api.deleteColor(color.colorId);
      const colList = await api.getColors();
      setColors(colList);
    } catch (err: any) {
      setColorActionError(formatApiError(err, 'Failed to delete vehicle color'));
    }
  };

  // --- Tax Configuration CRUD Handlers ---
  const handleCreateTax = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageCategories) return;
    if (!newTaxName.trim()) return;
    setTaxSaving(true);
    setTaxActionError(null);
    try {
      await api.createTaxConfig({
        name: newTaxName.trim(),
        ratePct: parseFloat(newTaxRate) || 0,
        taxType: newTaxType,
        applicableCustomerType: newTaxCustomerType,
        applicableVehicleType: newTaxVehicleType,
        description: newTaxDescription.trim() || undefined,
      });
      setNewTaxName('');
      setNewTaxRate('0');
      setNewTaxType('VAT');
      setNewTaxCustomerType('ALL');
      setNewTaxVehicleType('ALL');
      setNewTaxDescription('');
      await fetchReferenceData();
      await fetchItems();
    } catch (err: any) {
      setTaxActionError(formatApiError(err, 'Failed to create tax configuration'));
    } finally {
      setTaxSaving(false);
    }
  };

  const handleStartEditTax = (tax: TaxConfiguration) => {
    setEditingTaxId(tax.taxConfigId);
    setEditingTaxName(tax.taxName);
    setEditingTaxRate(String(tax.taxRatePct));
    setTaxActionError(null);
  };

  const handleCancelEditTax = () => {
    setEditingTaxId(null);
    setEditingTaxName('');
    setEditingTaxRate('0');
    setTaxActionError(null);
  };

  const handleSaveEditTax = async (id: number) => {
    if (!editingTaxName.trim()) return;
    setTaxSaving(true);
    setTaxActionError(null);
    try {
      await api.updateTaxConfig(id, {
        name: editingTaxName.trim(),
        ratePct: parseFloat(editingTaxRate) || 0,
      });
      setEditingTaxId(null);
      setEditingTaxName('');
      await fetchReferenceData();
      await fetchItems();
    } catch (err: any) {
      setTaxActionError(formatApiError(err, 'Failed to update tax configuration'));
    } finally {
      setTaxSaving(false);
    }
  };

  const handleDeleteTax = async (tax: TaxConfiguration) => {
    const confirmed = await showConfirm({
      title: 'Delete Tax Rate Configuration',
      message: `Are you sure you want to delete tax rate "${tax.taxName}" (${tax.taxRatePct}%)?`,
      confirmText: 'Delete Tax Rate',
      variant: 'danger',
    });
    if (!confirmed) return;
    setTaxActionError(null);
    try {
      await api.deleteTaxConfig(tax.taxConfigId);
      await fetchReferenceData();
      await fetchItems();
    } catch (err: any) {
      setTaxActionError(formatApiError(err, 'Failed to delete tax configuration'));
    }
  };

  const handleOpenTaxModal = async () => {
    setIsTaxModalOpen(true);
    setTaxActionError(null);
    try {
      const taxes = await api.getTaxConfigs();
      setTaxConfigs(taxes);
    } catch (e: any) {
      console.error('Failed refreshing tax configs on open:', e);
    }
  };

  // Metrics
  const totalModels = items.length;
  const motorcycles = items.filter((i) => i.category?.categoryName === 'MOTORCYCLE').length;
  const threeWheelers = items.filter((i) => i.category?.categoryName === 'THREE_WHEELER').length;
  const totalPhysicalUnits = items.reduce((sum, item) => sum + (item.totalUnits || 0), 0);

  return (
    <div style={{ padding: '2rem', maxWidth: '1600px', margin: '0 auto' }}>
      {/* Breadcrumbs & Top Header */}
      <div style={{ marginBottom: '1.75rem' }}>
        <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--accent-cyan)', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span>★ Core Masters</span>
          <span style={{ color: 'var(--text-muted)' }}>/</span>
          <span>Product Catalog</span>
          <span style={{ color: 'var(--text-muted)' }}>/</span>
          <span style={{ color: 'var(--text-primary)' }}>Vehicle Models & Inventory</span>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', marginBottom: '0.4rem' }}>
              <div style={{ padding: '0.6rem', background: 'rgba(99, 102, 241, 0.12)', border: '1px solid rgba(99, 102, 241, 0.3)', borderRadius: 'var(--radius-md)', color: 'var(--accent-indigo)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Package size={24} />
              </div>
              <div>
                <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0, letterSpacing: '-0.02em' }}>
                  Product & Vehicle Master Data
                </h1>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginTop: '0.2rem' }}>
                  <span className="mono-code" style={{ fontSize: '0.65rem', background: 'rgba(99, 102, 241, 0.15)', color: 'var(--accent-indigo)', borderColor: 'rgba(99, 102, 241, 0.3)' }}>
                    Catalog Master
                  </span>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                    Master catalog of motorcycles, three-wheelers, and imported vehicles with tax & pricing rules
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
            {canManageCategories && (
              <>
                <button className="btn btn-secondary" onClick={() => setIsCategoryModalOpen(true)}>
                  + Category
                </button>
                <button className="btn btn-secondary" onClick={() => setIsBrandModalOpen(true)}>
                  + Brand
                </button>
                <button className="btn btn-secondary" onClick={handleOpenColorModal} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  <Palette size={14} /> + Color
                </button>
                <button className="btn btn-secondary" onClick={handleOpenTaxModal}>
                  + Tax Rate
                </button>
              </>
            )}
            {canCreateProduct && (
              <button className="btn btn-cyan" onClick={handleOpenCreate} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Plus size={17} /> New Product Item
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Metric Cards */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
        gap: '1.25rem',
        marginBottom: '2rem',
      }}>
        <div className="card" style={{ padding: '1.35rem', position: 'relative', overflow: 'hidden' }}>
          <div style={{ position: 'absolute', top: 0, left: 0, width: '4px', height: '100%', background: 'var(--accent-indigo)' }} />
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Active Models</span>
            <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'rgba(99, 102, 241, 0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent-indigo)' }}>
              <Package size={18} />
            </div>
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 800, color: 'var(--text-primary)', fontFamily: 'monospace', letterSpacing: '-0.02em' }}>
            {totalModels}
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.35rem' }}>
            Registered SKU/Models
          </div>
        </div>

        <div className="card" style={{ padding: '1.35rem', position: 'relative', overflow: 'hidden' }}>
          <div style={{ position: 'absolute', top: 0, left: 0, width: '4px', height: '100%', background: 'var(--accent-cyan)' }} />
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Motorcycle Models</span>
            <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'rgba(6, 182, 212, 0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent-cyan)' }}>
              <Car size={18} />
            </div>
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 800, color: 'var(--accent-cyan)', fontFamily: 'monospace', letterSpacing: '-0.02em' }}>
            {motorcycles}
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.35rem' }}>
            Boxer, Lifan & Haojue
          </div>
        </div>

        <div className="card" style={{ padding: '1.35rem', position: 'relative', overflow: 'hidden' }}>
          <div style={{ position: 'absolute', top: 0, left: 0, width: '4px', height: '100%', background: 'var(--accent-amber)' }} />
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Three-Wheeled Models</span>
            <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'rgba(245, 158, 11, 0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent-amber)' }}>
              <Layers size={18} />
            </div>
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 800, color: 'var(--accent-amber)', fontFamily: 'monospace', letterSpacing: '-0.02em' }}>
            {threeWheelers}
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.35rem' }}>
            Bajaj Maxima, TVS King
          </div>
        </div>

        <div className="card" style={{ padding: '1.35rem', position: 'relative', overflow: 'hidden' }}>
          <div style={{ position: 'absolute', top: 0, left: 0, width: '4px', height: '100%', background: 'var(--accent-emerald)' }} />
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Chassis Physical Units</span>
            <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'rgba(16, 185, 129, 0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent-emerald)' }}>
              <Boxes size={18} />
            </div>
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 800, color: 'var(--accent-emerald)', fontFamily: 'monospace', letterSpacing: '-0.02em' }}>
            {totalPhysicalUnits}
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.35rem' }}>
            In warehouse inventory
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="card" style={{ padding: '1.25rem', marginBottom: '1.75rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <select
              className="input"
              style={{ width: '190px', height: '38px', fontSize: '0.85rem' }}
              value={selectedCat}
              onChange={(e) => setSelectedCat(e.target.value)}
            >
              <option value="ALL">All Categories</option>
              {categories.map((c) => (
                <option key={c.categoryId} value={c.categoryId}>
                  {c.categoryName}
                </option>
              ))}
            </select>

            <select
              className="input"
              style={{ width: '170px', height: '38px', fontSize: '0.85rem' }}
              value={selectedBrand}
              onChange={(e) => setSelectedBrand(e.target.value)}
            >
              <option value="ALL">All Brands</option>
              {brands.map((b) => (
                <option key={b.brandId} value={b.brandId}>
                  {b.brandName}
                </option>
              ))}
            </select>
          </div>

          <div style={{ position: 'relative', width: '320px' }}>
            <Search
              size={16}
              color="var(--text-muted)"
              style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="text"
              className="input"
              style={{ paddingLeft: '2.4rem', height: '38px', fontSize: '0.85rem' }}
              placeholder="Search code, item name, model..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Product Items Table */}
      <div className="card" style={{ overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table className="table" style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: 'var(--bg-table-header)', borderBottom: '1px solid var(--border-color)' }}>
                <th style={{ padding: '0.9rem 1.25rem', textAlign: 'left', fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Item Code</th>
                <th style={{ padding: '0.9rem 1.25rem', textAlign: 'left', fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Product / Vehicle Model</th>
                <th style={{ padding: '0.9rem 1.25rem', textAlign: 'left', fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Category</th>
                <th style={{ padding: '0.9rem 1.25rem', textAlign: 'left', fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Brand</th>
                <th style={{ padding: '0.9rem 1.25rem', textAlign: 'right', fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Selling Price</th>
                <th style={{ padding: '0.9rem 1.25rem', textAlign: 'center', fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Tax Config</th>
                <th style={{ padding: '0.9rem 1.25rem', textAlign: 'center', fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Physical Stock</th>
                <th style={{ padding: '0.9rem 1.25rem', textAlign: 'center', fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Reorder Alert</th>
                <th style={{ padding: '0.9rem 1.25rem', textAlign: 'center', fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9} style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
                    Loading product catalog...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={9} style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
                    No product models found. Click "+ New Product Item" to register your first model.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item.itemId} style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.05)' }}>
                    <td style={{ padding: '1rem 1.25rem' }}>
                      <span className="mono-code" style={{ color: 'var(--accent-amber)', borderColor: 'rgba(245, 158, 11, 0.3)', background: 'rgba(245, 158, 11, 0.08)' }}>
                        {item.itemCode}
                      </span>
                    </td>
                    <td style={{ padding: '1rem 1.25rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '0.95rem' }}>
                          {item.brand?.brandName ? `${item.brand.brandName} ` : ''}{item.model || item.itemName}{item.modelYear ? ` ${item.modelYear}` : ''}
                        </span>
                        <span className="badge badge-subtle" style={{ fontSize: '0.68rem' }}>
                          {item.newOrUsed || 'NEW'}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--accent-cyan)', marginTop: '0.15rem' }}>
                        {item.itemName} · Code: {item.itemCode}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap', marginTop: '0.35rem' }}>
                        {item.powertrain && (
                          <span className="badge badge-cyan" style={{ fontSize: '0.68rem', padding: '0.15rem 0.45rem' }}>
                            ⚡ {item.powertrain}
                          </span>
                        )}
                        {item.fuelEnergyType && (
                          <span className="badge badge-amber" style={{ fontSize: '0.68rem', padding: '0.15rem 0.45rem' }}>
                            ⛽ {item.fuelEnergyType}
                          </span>
                        )}
                        {item.drivingRangeKm && (
                          <span className="badge badge-indigo" style={{ fontSize: '0.68rem', padding: '0.15rem 0.45rem' }}>
                            🛣️ {item.drivingRangeKm} km
                          </span>
                        )}
                        {item.batteryPowerKwh && (
                          <span className="badge badge-emerald" style={{ fontSize: '0.68rem', padding: '0.15rem 0.45rem' }}>
                            🔋 {item.batteryPowerKwh} kWh
                          </span>
                        )}
                        {item.colour && (
                          <span className="badge badge-secondary" style={{ fontSize: '0.68rem', padding: '0.15rem 0.45rem' }}>
                            🎨 {item.colour}
                          </span>
                        )}
                      </div>
                    </td>
                    <td style={{ padding: '1rem 1.25rem' }}>
                      <span className="badge badge-indigo">
                        {item.category?.categoryName || '—'}
                      </span>
                    </td>
                    <td style={{ padding: '1rem 1.25rem' }}>
                      <span className="badge badge-cyan">
                        {item.brand?.brandName || '—'}
                      </span>
                    </td>
                    <td style={{ padding: '1rem 1.25rem', textAlign: 'right' }}>
                      <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'monospace' }}>
                        ETB {Number(item.sellingPrice).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </div>
                    </td>
                    <td style={{ padding: '1rem 1.25rem', textAlign: 'center' }}>
                      <span className="badge badge-emerald">
                        <Percent size={11} /> {item.taxConfig?.taxName || 'VAT 15%'}
                      </span>
                    </td>
                    <td style={{ padding: '1rem 1.25rem', textAlign: 'center' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', justifyContent: 'center' }}>
                        <span className="mono-code" style={{ fontWeight: 800, color: 'var(--accent-cyan)' }}>
                          {item.totalUnits ?? 0}
                        </span>
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>units</span>
                      </div>
                    </td>
                    <td style={{ padding: '1rem 1.25rem', textAlign: 'center' }}>
                      {(item.totalUnits ?? 0) <= item.reorderLevel ? (
                        <span className="badge badge-rose">
                          <AlertTriangle size={12} /> Low (≤{item.reorderLevel})
                        </span>
                      ) : (
                        <span className="badge badge-emerald">
                          <CheckCircle2 size={12} /> Adequate
                        </span>
                      )}
                    </td>
                    <td style={{ padding: '1rem 1.25rem', textAlign: 'center' }}>
                      {canEditProduct && (
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleOpenEditProduct(item)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            fontSize: '0.75rem',
                            padding: '0.35rem 0.65rem',
                          }}
                          title="Edit Product Model"
                        >
                          <Edit2 size={12} /> Edit
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* CREATE PRODUCT MODAL */}
      {isCreateOpen && (
        <div className="modal-backdrop">
          <div className="modal-content">
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: 'var(--radius-md)',
                  background: 'rgba(99, 102, 241, 0.15)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                  <Package size={20} color="var(--accent-indigo)" />
                </div>
                <div>
                  <h3 style={{ fontSize: '1.15rem', fontWeight: 700 }}>Register Product Item (Model)</h3>
                  <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    Add vehicle model or motorcycle specifications to master catalog
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsCreateOpen(false)}
                className="btn btn-secondary"
                style={{ padding: '0.35rem 0.65rem', borderRadius: '8px' }}
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCreateItem}>
              <div className="modal-body">
                <ModalErrorAlert error={formError} onDismiss={() => setFormError(null)} />

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div className="form-group">
                    <label className="form-label">Item Code (SKU / Model Code) *</label>
                    <input
                      type="text"
                      className="input-field"
                      placeholder="e.g. KB-MC-BOXER150"
                      required
                      value={formData.itemCode}
                      onChange={(e) => setFormData({ ...formData, itemCode: e.target.value })}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Item Name *</label>
                    <input
                      type="text"
                      className="input-field"
                      placeholder="e.g. Bajaj Boxer BM 150 Motorcycle"
                      required
                      value={formData.itemName}
                      onChange={(e) => setFormData({ ...formData, itemName: e.target.value })}
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div className="form-group">
                    <label className="form-label">Vehicle Category *</label>
                    <select
                      className="select-field"
                      required
                      value={formData.categoryId}
                      onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
                    >
                      {categories.map((c) => (
                        <option key={c.categoryId} value={c.categoryId}>
                          {c.categoryName}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Brand</label>
                    <select
                      className="select-field"
                      value={formData.brandId}
                      onChange={(e) => setFormData({ ...formData, brandId: e.target.value })}
                    >
                      <option value="">Select Brand</option>
                      {brands.map((b) => (
                        <option key={b.brandId} value={b.brandId}>
                          {b.brandName}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div className="form-group">
                    <label className="form-label">Model Specifics</label>
                    <input
                      type="text"
                      className="input-field"
                      placeholder="e.g. Boxer BM 150cc 4-Speed"
                      value={formData.model}
                      onChange={(e) => setFormData({ ...formData, model: e.target.value })}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Unit of Measure (UoM) *</label>
                    <select
                      className="select-field"
                      required
                      value={formData.uomId}
                      onChange={(e) => setFormData({ ...formData, uomId: e.target.value })}
                    >
                      {uoms.map((u) => (
                        <option key={u.uomId} value={u.uomId}>
                          {u.uomName}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Product Classification *</label>
                  <select
                    className="select-field"
                    required
                    value={formData.itemType}
                    onChange={(e) => setFormData({ ...formData, itemType: e.target.value })}
                  >
                    <option value="VEHICLE">Finished Vehicle (VEHICLE)</option>
                    <option value="CKD_KIT">CKD Kit (CKD_KIT)</option>
                    <option value="SKD_KIT">SKD Kit (SKD_KIT)</option>
                    <option value="CKD_COMPONENT">Assembly Component (CKD_COMPONENT)</option>
                    <option value="SPARE_PART">Spare Part (SPARE_PART)</option>
                    <option value="GENERAL_ITEM">General Inventory Item (GENERAL_ITEM)</option>
                  </select>
                </div>

                {/* Vehicle Specifications: Colour, Engine Capacity, Battery Power (Stories 2.1 & 2.2) */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem' }}>
                  <div className="form-group">
                    <label className="form-label">Vehicle Colour</label>
                    <select
                      className="select-field"
                      value={formData.colour}
                      onChange={(e) => setFormData({ ...formData, colour: e.target.value })}
                    >
                      <option value="">Select Colour</option>
                      {colors.map((c) => (
                        <option key={c.colorId} value={c.colorName}>
                          {c.colorName}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Engine / Motor Capacity</label>
                    <input
                      type="text"
                      className="input-field"
                      placeholder="e.g. 150cc, 200cc, or 4 kW"
                      value={formData.engineCapacityCc}
                      onChange={(e) => setFormData({ ...formData, engineCapacityCc: e.target.value })}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Battery Power (kWh)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      className="input-field"
                      placeholder="e.g. 7.2 (for EVs)"
                      value={formData.batteryPowerKwh}
                      onChange={(e) => setFormData({ ...formData, batteryPowerKwh: e.target.value })}
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div className="form-group">
                    <label className="form-label">
                      Selling Price (ETB) {formData.itemType === 'VEHICLE' ? '*' : '(Optional)'}
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      className="input-field"
                      placeholder={formData.itemType === 'VEHICLE' ? 'e.g. 185000.00' : 'Optional (0 if internal/assembly)'}
                      required={formData.itemType === 'VEHICLE'}
                      value={formData.sellingPrice}
                      onChange={(e) => setFormData({ ...formData, sellingPrice: e.target.value })}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">VAT / Tax Configuration</label>
                    <select
                      className="select-field"
                      value={formData.taxConfigId}
                      onChange={(e) => setFormData({ ...formData, taxConfigId: e.target.value })}
                    >
                      {taxConfigs.map((t) => (
                        <option key={t.taxConfigId} value={t.taxConfigId}>
                          {t.taxName} ({t.taxRatePct}%)
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div className="form-group">
                    <label className="form-label">Reorder Level (Alert Threshold)</label>
                    <input
                      type="number"
                      className="input-field"
                      placeholder="5"
                      value={formData.reorderLevel}
                      onChange={(e) => setFormData({ ...formData, reorderLevel: e.target.value })}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Weight per Unit (KG)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      className="input-field"
                      placeholder="e.g. 145.50"
                      value={formData.weightKg}
                      onChange={(e) => setFormData({ ...formData, weightKg: e.target.value })}
                    />
                  </div>
                </div>
              </div>

              {specFields}
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setIsCreateOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-cyan" disabled={submitting}>
                  {submitting ? 'Saving...' : 'Register Item'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT PRODUCT MODAL */}
      {editingProduct && (
        <div className="modal-backdrop">
          <div className="modal-content">
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: 'var(--radius-md)',
                  background: 'rgba(99, 102, 241, 0.15)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                  <Edit2 size={20} color="var(--accent-indigo)" />
                </div>
                <div>
                  <h3 style={{ fontSize: '1.15rem', fontWeight: 700 }}>Edit Product Item (Model)</h3>
                  <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    Update specifications and pricing for {editingProduct.itemName} ({editingProduct.itemCode})
                  </p>
                </div>
              </div>
              <button
                onClick={() => setEditingProduct(null)}
                className="btn btn-secondary"
                style={{ padding: '0.35rem 0.65rem', borderRadius: '8px' }}
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleUpdateProduct}>
              <div className="modal-body">
                <ModalErrorAlert error={editProductError} onDismiss={() => setEditProductError(null)} />

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div className="form-group">
                    <label className="form-label">Item Code (SKU / Model Code) *</label>
                    <input
                      type="text"
                      className="input-field"
                      required
                      value={editFormData.itemCode}
                      onChange={(e) => setEditFormData({ ...editFormData, itemCode: e.target.value })}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Item Name *</label>
                    <input
                      type="text"
                      className="input-field"
                      required
                      value={editFormData.itemName}
                      onChange={(e) => setEditFormData({ ...editFormData, itemName: e.target.value })}
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div className="form-group">
                    <label className="form-label">Vehicle Category *</label>
                    <select
                      className="select-field"
                      required
                      value={editFormData.categoryId}
                      onChange={(e) => setEditFormData({ ...editFormData, categoryId: e.target.value })}
                    >
                      {categories.map((c) => (
                        <option key={c.categoryId} value={c.categoryId}>
                          {c.categoryName}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Brand</label>
                    <select
                      className="select-field"
                      value={editFormData.brandId}
                      onChange={(e) => setEditFormData({ ...editFormData, brandId: e.target.value })}
                    >
                      <option value="">Select Brand</option>
                      {brands.map((b) => (
                        <option key={b.brandId} value={b.brandId}>
                          {b.brandName}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div className="form-group">
                    <label className="form-label">Model Specifics</label>
                    <input
                      type="text"
                      className="input-field"
                      value={editFormData.model}
                      onChange={(e) => setEditFormData({ ...editFormData, model: e.target.value })}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Unit of Measure (UoM) *</label>
                    <select
                      className="select-field"
                      required
                      value={editFormData.uomId}
                      onChange={(e) => setEditFormData({ ...editFormData, uomId: e.target.value })}
                    >
                      {uoms.map((u) => (
                        <option key={u.uomId} value={u.uomId}>
                          {u.uomName}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Product Classification *</label>
                  <select
                    className="select-field"
                    required
                    value={editFormData.itemType}
                    onChange={(e) => setEditFormData({ ...editFormData, itemType: e.target.value })}
                  >
                    <option value="VEHICLE">Finished Vehicle (VEHICLE)</option>
                    <option value="CKD_KIT">CKD Kit (CKD_KIT)</option>
                    <option value="SKD_KIT">SKD Kit (SKD_KIT)</option>
                    <option value="CKD_COMPONENT">Assembly Component (CKD_COMPONENT)</option>
                    <option value="SPARE_PART">Spare Part (SPARE_PART)</option>
                    <option value="GENERAL_ITEM">General Inventory Item (GENERAL_ITEM)</option>
                  </select>
                </div>

                {/* Edit Vehicle Specifications: Colour, Engine Capacity, Battery Power */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem' }}>
                  <div className="form-group">
                    <label className="form-label">Vehicle Colour</label>
                    <select
                      className="select-field"
                      value={editFormData.colour}
                      onChange={(e) => setEditFormData({ ...editFormData, colour: e.target.value })}
                    >
                      <option value="">Select Colour</option>
                      {colors.map((c) => (
                        <option key={c.colorId} value={c.colorName}>
                          {c.colorName}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Engine / Motor Capacity</label>
                    <input
                      type="text"
                      className="input-field"
                      placeholder="e.g. 150cc, 200cc, or 4 kW"
                      value={editFormData.engineCapacityCc}
                      onChange={(e) => setEditFormData({ ...editFormData, engineCapacityCc: e.target.value })}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Battery Power (kWh)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      className="input-field"
                      placeholder="e.g. 7.2 (for EVs)"
                      value={editFormData.batteryPowerKwh}
                      onChange={(e) => setEditFormData({ ...editFormData, batteryPowerKwh: e.target.value })}
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div className="form-group">
                    <label className="form-label">
                      Selling Price (ETB) {editFormData.itemType === 'VEHICLE' ? '*' : '(Optional)'}
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      className="input-field"
                      placeholder={editFormData.itemType === 'VEHICLE' ? 'e.g. 185000.00' : 'Optional (0 if internal/assembly)'}
                      required={editFormData.itemType === 'VEHICLE'}
                      value={editFormData.sellingPrice}
                      onChange={(e) => setEditFormData({ ...editFormData, sellingPrice: e.target.value })}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">VAT / Tax Configuration</label>
                    <select
                      className="select-field"
                      value={editFormData.taxConfigId}
                      onChange={(e) => setEditFormData({ ...editFormData, taxConfigId: e.target.value })}
                    >
                      {taxConfigs.map((t) => (
                        <option key={t.taxConfigId} value={t.taxConfigId}>
                          {t.taxName} ({t.taxRatePct}%)
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div className="form-group">
                    <label className="form-label">Reorder Level (Alert Threshold)</label>
                    <input
                      type="number"
                      className="input-field"
                      value={editFormData.reorderLevel}
                      onChange={(e) => setEditFormData({ ...editFormData, reorderLevel: e.target.value })}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Weight per Unit (KG)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      className="input-field"
                      value={editFormData.weightKg}
                      onChange={(e) => setEditFormData({ ...editFormData, weightKg: e.target.value })}
                    />
                  </div>
                </div>
              </div>

              {specFields}
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setEditingProduct(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-indigo" disabled={editProductSubmitting}>
                  {editProductSubmitting ? 'Saving Changes...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PRODUCT CATEGORIES MANAGER MODAL */}
      {isCategoryModalOpen && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: '560px' }}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <div
                  style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: 'var(--radius-md)',
                    background: 'rgba(6, 182, 212, 0.15)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'var(--accent-cyan)',
                  }}
                >
                  <Layers size={18} />
                </div>
                <div>
                  <h3 style={{ fontSize: '1.15rem', fontWeight: 700 }}>Product Categories Manager</h3>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    {categories.length} registered vehicle & parts categories
                  </div>
                </div>
              </div>
              <button
                onClick={() => {
                  setIsCategoryModalOpen(false);
                  setEditingCatId(null);
                  setCatActionError(null);
                }}
                className="btn btn-secondary"
                style={{ padding: '0.35rem 0.65rem', borderRadius: '8px' }}
              >
                <X size={16} />
              </button>
            </div>

            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <ModalErrorAlert error={catActionError} onDismiss={() => setCatActionError(null)} />

              {/* Add New Category Card */}
              <div
                style={{
                  padding: '1rem',
                  background: 'rgba(255, 255, 255, 0.02)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 'var(--radius-md)',
                }}
              >
                <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.6rem' }}>
                  + ADD NEW CATEGORY
                </div>
                <form onSubmit={handleCreateCategory} style={{ display: 'flex', gap: '0.6rem' }}>
                  <input
                    type="text"
                    className="input-field"
                    placeholder="e.g. ELECTRIC_VEHICLE, ACCESSORIES"
                    required
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    style={{ flex: 1 }}
                  />
                  <button type="submit" className="btn btn-cyan" disabled={catSaving} style={{ whiteSpace: 'nowrap' }}>
                    {catSaving ? 'Adding...' : '+ Add Category'}
                  </button>
                </form>
              </div>

              {/* Existing Categories List */}
              <div>
                <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.6rem' }}>
                  EXISTING CATEGORIES ({categories.length})
                </div>
                <div
                  style={{
                    maxHeight: '280px',
                    overflowY: 'auto',
                    border: '1px solid var(--border-color)',
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--bg-table)',
                  }}
                >
                  {categories.length === 0 ? (
                    <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                      No categories found. Create one above.
                    </div>
                  ) : (
                    categories.map((cat, idx) => (
                      <div
                        key={cat.categoryId}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '0.75rem 1rem',
                          borderBottom: idx < categories.length - 1 ? '1px solid rgba(255, 255, 255, 0.05)' : 'none',
                          background: editingCatId === cat.categoryId ? 'rgba(6, 182, 212, 0.08)' : 'transparent',
                        }}
                      >
                        {editingCatId === cat.categoryId ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', width: '100%' }}>
                            <input
                              type="text"
                              className="input-field"
                              value={editingCatName}
                              onChange={(e) => setEditingCatName(e.target.value)}
                              style={{ flex: 1, padding: '0.4rem 0.65rem', fontSize: '0.85rem' }}
                              autoFocus
                            />
                            <button
                              type="button"
                              className="btn btn-cyan btn-sm"
                              onClick={() => handleSaveEditCategory(cat.categoryId)}
                              disabled={catSaving}
                              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.75rem' }}
                            >
                              <Check size={13} /> Save
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={handleCancelEditCategory}
                              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.75rem' }}
                            >
                              <RotateCcw size={13} /> Cancel
                            </button>
                          </div>
                        ) : (
                          <>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                              <span className="mono-code" style={{ color: 'var(--accent-cyan)', fontSize: '0.85rem', fontWeight: 600 }}>
                                {cat.categoryName}
                              </span>
                              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                #{cat.categoryId}
                              </span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => handleStartEditCategory(cat)}
                                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.75rem', padding: '0.35rem 0.6rem' }}
                                title="Edit Category"
                              >
                                <Edit2 size={12} /> Edit
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => handleDeleteCategory(cat)}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.3rem',
                                  fontSize: '0.75rem',
                                  padding: '0.35rem 0.6rem',
                                  color: '#f87171',
                                  borderColor: 'rgba(239, 68, 68, 0.3)',
                                }}
                                title="Delete Category"
                              >
                                <Trash2 size={12} /> Delete
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setIsCategoryModalOpen(false);
                  setEditingCatId(null);
                  setCatActionError(null);
                }}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PRODUCT BRANDS MANAGER MODAL */}
      {isBrandModalOpen && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: '560px' }}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <div
                  style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: 'var(--radius-md)',
                    background: 'rgba(59, 130, 246, 0.15)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'var(--accent-blue)',
                  }}
                >
                  <Car size={18} />
                </div>
                <div>
                  <h3 style={{ fontSize: '1.15rem', fontWeight: 700 }}>Product Brands Manager</h3>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    {brands.length} registered vehicle & equipment brands
                  </div>
                </div>
              </div>
              <button
                onClick={() => {
                  setIsBrandModalOpen(false);
                  setEditingBrandId(null);
                  setBrandActionError(null);
                }}
                className="btn btn-secondary"
                style={{ padding: '0.35rem 0.65rem', borderRadius: '8px' }}
              >
                <X size={16} />
              </button>
            </div>

            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <ModalErrorAlert error={brandActionError} onDismiss={() => setBrandActionError(null)} />

              {/* Add New Brand Card */}
              <div
                style={{
                  padding: '1rem',
                  background: 'rgba(255, 255, 255, 0.02)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 'var(--radius-md)',
                }}
              >
                <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.6rem' }}>
                  + ADD NEW BRAND
                </div>
                <form onSubmit={handleCreateBrand} style={{ display: 'flex', gap: '0.6rem' }}>
                  <input
                    type="text"
                    className="input-field"
                    placeholder="e.g. Hero MotoCorp, Bajaj, TVS"
                    required
                    value={newBrandName}
                    onChange={(e) => setNewBrandName(e.target.value)}
                    style={{ flex: 1 }}
                  />
                  <button type="submit" className="btn btn-cyan" disabled={brandSaving} style={{ whiteSpace: 'nowrap' }}>
                    {brandSaving ? 'Adding...' : '+ Add Brand'}
                  </button>
                </form>
              </div>

              {/* Existing Brands List */}
              <div>
                <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.6rem' }}>
                  EXISTING BRANDS ({brands.length})
                </div>
                <div
                  style={{
                    maxHeight: '280px',
                    overflowY: 'auto',
                    border: '1px solid var(--border-color)',
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--bg-table)',
                  }}
                >
                  {brands.length === 0 ? (
                    <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                      No brands found. Create one above.
                    </div>
                  ) : (
                    brands.map((brand, idx) => (
                      <div
                        key={brand.brandId}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '0.75rem 1rem',
                          borderBottom: idx < brands.length - 1 ? '1px solid rgba(255, 255, 255, 0.05)' : 'none',
                          background: editingBrandId === brand.brandId ? 'rgba(59, 130, 246, 0.08)' : 'transparent',
                        }}
                      >
                        {editingBrandId === brand.brandId ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', width: '100%' }}>
                            <input
                              type="text"
                              className="input-field"
                              value={editingBrandName}
                              onChange={(e) => setEditingBrandName(e.target.value)}
                              style={{ flex: 1, padding: '0.4rem 0.65rem', fontSize: '0.85rem' }}
                              autoFocus
                            />
                            <button
                              type="button"
                              className="btn btn-cyan btn-sm"
                              onClick={() => handleSaveEditBrand(brand.brandId)}
                              disabled={brandSaving}
                              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.75rem' }}
                            >
                              <Check size={13} /> Save
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={handleCancelEditBrand}
                              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.75rem' }}
                            >
                              <RotateCcw size={13} /> Cancel
                            </button>
                          </div>
                        ) : (
                          <>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                              <span style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.9rem' }}>
                                {brand.brandName}
                              </span>
                              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                #{brand.brandId}
                              </span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => handleStartEditBrand(brand)}
                                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.75rem', padding: '0.35rem 0.6rem' }}
                                title="Edit Brand"
                              >
                                <Edit2 size={12} /> Edit
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => handleDeleteBrand(brand)}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.3rem',
                                  fontSize: '0.75rem',
                                  padding: '0.35rem 0.6rem',
                                  color: '#f87171',
                                  borderColor: 'rgba(239, 68, 68, 0.3)',
                                }}
                                title="Delete Brand"
                              >
                                <Trash2 size={12} /> Delete
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setIsBrandModalOpen(false);
                  setEditingBrandId(null);
                  setBrandActionError(null);
                }}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VEHICLE COLOURS MANAGER MODAL */}
      {isColorModalOpen && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: '580px' }}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <div
                  style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: 'var(--radius-md)',
                    background: 'rgba(168, 85, 247, 0.15)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#a855f7',
                  }}
                >
                  <Palette size={18} />
                </div>
                <div>
                  <h3 style={{ fontSize: '1.15rem', fontWeight: 700 }}>Vehicle Colours Manager</h3>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    {colors.length} registered vehicle finishes & shades
                  </div>
                </div>
              </div>
              <button
                onClick={() => {
                  setIsColorModalOpen(false);
                  setEditingColorId(null);
                  setColorActionError(null);
                }}
                className="btn btn-secondary"
                style={{ padding: '0.35rem 0.65rem', borderRadius: '8px' }}
              >
                <X size={16} />
              </button>
            </div>

            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <ModalErrorAlert error={colorActionError} onDismiss={() => setColorActionError(null)} />

              {/* Add New Color Card */}
              <div
                style={{
                  padding: '1rem',
                  background: 'rgba(255, 255, 255, 0.02)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 'var(--radius-md)',
                }}
              >
                <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.6rem' }}>
                  + ADD NEW VEHICLE COLOUR
                </div>
                <form onSubmit={handleCreateColor} style={{ display: 'grid', gridTemplateColumns: '1fr auto auto', gap: '0.6rem', alignItems: 'center' }}>
                  <input
                    type="text"
                    className="input-field"
                    placeholder="e.g. Matte Charcoal, Electric Orange"
                    required
                    value={newColorName}
                    onChange={(e) => setNewColorName(e.target.value)}
                  />
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', background: 'var(--bg-table)', padding: '0.3rem 0.6rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)' }}>
                    <input
                      type="color"
                      value={newColorHex}
                      onChange={(e) => setNewColorHex(e.target.value)}
                      style={{ width: '26px', height: '26px', border: 'none', background: 'transparent', cursor: 'pointer', borderRadius: '4px' }}
                      title="Select Color Swatch"
                    />
                    <span style={{ fontSize: '0.75rem', fontFamily: 'monospace', color: 'var(--text-secondary)' }}>
                      {newColorHex.toUpperCase()}
                    </span>
                  </div>
                  <button type="submit" className="btn btn-cyan" disabled={colorSaving} style={{ whiteSpace: 'nowrap' }}>
                    {colorSaving ? 'Adding...' : '+ Add Color'}
                  </button>
                </form>
              </div>

              {/* Existing Colors List */}
              <div>
                <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.6rem' }}>
                  EXISTING COLOURS ({colors.length})
                </div>
                <div
                  style={{
                    maxHeight: '280px',
                    overflowY: 'auto',
                    border: '1px solid var(--border-color)',
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--bg-table)',
                  }}
                >
                  {colors.length === 0 ? (
                    <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                      No colors found. Create one above.
                    </div>
                  ) : (
                    colors.map((color, idx) => (
                      <div
                        key={color.colorId}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '0.75rem 1rem',
                          borderBottom: idx < colors.length - 1 ? '1px solid rgba(255, 255, 255, 0.05)' : 'none',
                          background: editingColorId === color.colorId ? 'rgba(168, 85, 247, 0.08)' : 'transparent',
                        }}
                      >
                        {editingColorId === color.colorId ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', width: '100%' }}>
                            <input
                              type="text"
                              className="input-field"
                              value={editingColorName}
                              onChange={(e) => setEditingColorName(e.target.value)}
                              style={{ flex: 1, padding: '0.4rem 0.65rem', fontSize: '0.85rem' }}
                              autoFocus
                            />
                            <input
                              type="color"
                              value={editingColorHex}
                              onChange={(e) => setEditingColorHex(e.target.value)}
                              style={{ width: '28px', height: '28px', border: 'none', background: 'transparent', cursor: 'pointer' }}
                            />
                            <button
                              type="button"
                              className="btn btn-cyan btn-sm"
                              onClick={() => handleSaveEditColor(color.colorId)}
                              disabled={colorSaving}
                              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.75rem' }}
                            >
                              <Check size={13} /> Save
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={handleCancelEditColor}
                              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.75rem' }}
                            >
                              <RotateCcw size={13} /> Cancel
                            </button>
                          </div>
                        ) : (
                          <>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                              <span
                                style={{
                                  width: '18px',
                                  height: '18px',
                                  borderRadius: '50%',
                                  backgroundColor: color.hexCode || '#666',
                                  border: '2px solid rgba(255, 255, 255, 0.2)',
                                  boxShadow: '0 0 6px rgba(0,0,0,0.3)',
                                  display: 'inline-block',
                                  flexShrink: 0,
                                }}
                              />
                              <span style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.9rem' }}>
                                {color.colorName}
                              </span>
                              {color.hexCode && (
                                <span className="mono-code" style={{ fontSize: '0.68rem', padding: '0.1rem 0.4rem' }}>
                                  {color.hexCode.toUpperCase()}
                                </span>
                              )}
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => handleStartEditColor(color)}
                                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.75rem', padding: '0.35rem 0.6rem' }}
                                title="Edit Color"
                              >
                                <Edit2 size={12} /> Edit
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => handleDeleteColor(color)}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.3rem',
                                  fontSize: '0.75rem',
                                  padding: '0.35rem 0.6rem',
                                  color: '#f87171',
                                  borderColor: 'rgba(239, 68, 68, 0.3)',
                                }}
                                title="Delete Color"
                              >
                                <Trash2 size={12} /> Delete
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setIsColorModalOpen(false);
                  setEditingColorId(null);
                  setColorActionError(null);
                }}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VAT / TAX CONFIGURATIONS MANAGER MODAL */}
      {isTaxModalOpen && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: '780px' }}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <div
                  style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: 'var(--radius-md)',
                    background: 'rgba(245, 158, 11, 0.15)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'var(--accent-amber)',
                  }}
                >
                  <Percent size={18} />
                </div>
                <div>
                  <h3 style={{ fontSize: '1.15rem', fontWeight: 700 }}>Multi-Tax Rate Configuration & Applicability</h3>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    {taxConfigs.length} configured tax tiers
                  </div>
                </div>
              </div>
              <button
                onClick={() => {
                  setIsTaxModalOpen(false);
                  setEditingTaxId(null);
                  setTaxActionError(null);
                }}
                className="btn btn-secondary"
                style={{ padding: '0.35rem 0.65rem', borderRadius: '8px' }}
              >
                <X size={16} />
              </button>
            </div>

            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <ModalErrorAlert error={taxActionError} onDismiss={() => setTaxActionError(null)} />

              {/* Add New Tax Config Card */}
              <div
                style={{
                  padding: '1.15rem',
                  background: 'rgba(255, 255, 255, 0.02)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 'var(--radius-md)',
                }}
              >
                <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.75rem' }}>
                  + ADD NEW TAX CONFIGURATION
                </div>
                <form onSubmit={handleCreateTax} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {/* Row 1: Tax Name, Rate %, Tax Type */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1.8fr 1fr 1fr', gap: '0.75rem' }}>
                    <div>
                      <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.2rem' }}>Tax Name *</label>
                      <input
                        type="text"
                        className="input-field"
                        placeholder="e.g. Electric Vehicle Green Incentive VAT"
                        required
                        value={newTaxName}
                        onChange={(e) => setNewTaxName(e.target.value)}
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.2rem' }}>Rate % *</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max="100"
                        className="input-field"
                        placeholder="e.g. 5.00"
                        required
                        value={newTaxRate}
                        onChange={(e) => setNewTaxRate(e.target.value)}
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.2rem' }}>Tax Type *</label>
                      <select
                        className="select-field"
                        value={newTaxType}
                        onChange={(e) => setNewTaxType(e.target.value as any)}
                      >
                        <option value="VAT">VAT (Value Added)</option>
                        <option value="EXCISE">Excise Duty</option>
                        <option value="WHT">WHT (Withholding)</option>
                      </select>
                    </div>
                  </div>

                  {/* Row 2: Applicable Vehicle / Category, Customer Type, Description, Add Button */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1.2fr 1.6fr auto', gap: '0.75rem', alignItems: 'end' }}>
                    <div>
                      <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.2rem' }}>Applicable Category / Vehicle</label>
                      <select
                        className="select-field"
                        value={newTaxVehicleType}
                        onChange={(e) => setNewTaxVehicleType(e.target.value)}
                      >
                        <option value="ALL">ALL (All Products / Models)</option>
                        {Array.from(new Set([
                          ...categories.map((c) => c.categoryName),
                          'MOTORCYCLE',
                          'THREE_WHEELER',
                          'ELECTRIC_VEHICLE',
                          'IMPORTED_VEHICLE',
                          'SPARE_PARTS',
                          'ACCESSORIES',
                        ])).map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.2rem' }}>Applicable Customer Type</label>
                      <select
                        className="select-field"
                        value={newTaxCustomerType}
                        onChange={(e) => setNewTaxCustomerType(e.target.value)}
                      >
                        <option value="ALL">ALL (All Customers)</option>
                        <option value="DEALER">DEALER (Authorized Dealers)</option>
                        <option value="DIRECT_POS">DIRECT_POS (Retail & Walk-in)</option>
                        <option value="GOVERNMENT">GOVERNMENT (Institutions & Fleet)</option>
                        <option value="WHT_ONLY">WHT_ONLY (WHT Liable)</option>
                      </select>
                    </div>

                    <div>
                      <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.2rem' }}>Description</label>
                      <input
                        type="text"
                        className="input-field"
                        placeholder="e.g. Subsidized VAT for green transport initiatives"
                        value={newTaxDescription}
                        onChange={(e) => setNewTaxDescription(e.target.value)}
                      />
                    </div>

                    <button type="submit" className="btn btn-cyan" disabled={taxSaving} style={{ whiteSpace: 'nowrap', height: '38px', padding: '0 1.15rem' }}>
                      {taxSaving ? 'Adding...' : '+ Add Tax'}
                    </button>
                  </div>
                </form>
              </div>

              {/* Existing Tax Configurations List */}
              <div>
                <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.6rem' }}>
                  CONFIGURED TAX TIERS ({taxConfigs.length})
                </div>
                <div
                  style={{
                    maxHeight: '280px',
                    overflowY: 'auto',
                    border: '1px solid var(--border-color)',
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--bg-table)',
                  }}
                >
                  {taxConfigs.length === 0 ? (
                    <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                      No tax configurations found.
                    </div>
                  ) : (
                    taxConfigs.map((tax, idx) => (
                      <div
                        key={tax.taxConfigId}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '0.75rem 1rem',
                          borderBottom: idx < taxConfigs.length - 1 ? '1px solid rgba(255, 255, 255, 0.05)' : 'none',
                          background: editingTaxId === tax.taxConfigId ? 'rgba(245, 158, 11, 0.08)' : 'transparent',
                        }}
                      >
                        {editingTaxId === tax.taxConfigId ? (
                          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr auto auto', gap: '0.5rem', width: '100%', alignItems: 'center' }}>
                            <input
                              type="text"
                              className="input-field"
                              value={editingTaxName}
                              onChange={(e) => setEditingTaxName(e.target.value)}
                              style={{ padding: '0.4rem 0.65rem', fontSize: '0.85rem' }}
                              autoFocus
                            />
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              max="100"
                              className="input-field"
                              value={editingTaxRate}
                              onChange={(e) => setEditingTaxRate(e.target.value)}
                              style={{ padding: '0.4rem 0.65rem', fontSize: '0.85rem' }}
                            />
                            <button
                              type="button"
                              className="btn btn-cyan btn-sm"
                              onClick={() => handleSaveEditTax(tax.taxConfigId)}
                              disabled={taxSaving}
                              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.75rem' }}
                            >
                              <Check size={13} /> Save
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={handleCancelEditTax}
                              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.75rem' }}
                            >
                              <RotateCcw size={13} /> Cancel
                            </button>
                          </div>
                        ) : (
                          <>
                            <div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                                <span style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.9rem' }}>
                                  {tax.taxName}
                                </span>
                                <span className="badge badge-amber" style={{ fontSize: '0.75rem', fontWeight: 700 }}>
                                  {tax.taxRatePct}%
                                </span>
                                <span className={`badge ${tax.taxType === 'WHT' ? 'badge-rose' : tax.taxType === 'EXCISE' ? 'badge-cyan' : 'badge-emerald'}`} style={{ fontSize: '0.7rem' }}>
                                  {tax.taxType || 'VAT'}
                                </span>
                                {tax.applicableVehicleType && tax.applicableVehicleType !== 'ALL' && (
                                  <span className="badge badge-indigo" style={{ fontSize: '0.68rem' }}>
                                    Vehicles: {tax.applicableVehicleType}
                                  </span>
                                )}
                                {tax.applicableCustomerType && tax.applicableCustomerType !== 'ALL' && (
                                  <span className="badge badge-amber" style={{ fontSize: '0.68rem' }}>
                                    Customer: {tax.applicableCustomerType}
                                  </span>
                                )}
                              </div>
                              {tax.description && (
                                <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                                  {tax.description}
                                </div>
                              )}
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => handleStartEditTax(tax)}
                                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.75rem', padding: '0.35rem 0.6rem' }}
                                title="Edit Tax Configuration"
                              >
                                <Edit2 size={12} /> Edit
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => handleDeleteTax(tax)}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.3rem',
                                  fontSize: '0.75rem',
                                  padding: '0.35rem 0.6rem',
                                  color: '#f87171',
                                  borderColor: 'rgba(239, 68, 68, 0.3)',
                                }}
                                title="Delete Tax Configuration"
                              >
                                <Trash2 size={12} /> Delete
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setIsTaxModalOpen(false);
                  setEditingTaxId(null);
                  setTaxActionError(null);
                }}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
