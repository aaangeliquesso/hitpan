import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import {
  SafeAreaView,
} from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { ConfirmationModal } from '../../../shared/components/ConfirmationModal';
import { colors, spacing } from '../../../shared/ui/theme';
import { PRODUCT_CATEGORIES } from '../categories';
import type { NewPanItemInput } from '../services/panService';
import type { VanityItem } from '../../../types';
import { formatPartialDate } from '../../../shared/utils/partialDate';

const FIELD_WARNING_COLOR = '#B7791F';

interface AddPanItemModalProps {
  visible: boolean;
  onClose: () => void;
  onSave: (input: NewPanItemInput) => Promise<void>;
  customCategories?: string[];
  initialItem?: VanityItem;
}

interface FormFieldProps extends TextInputProps {
  label: string;
  required?: boolean;
  error?: string;
  containerStyle?: StyleProp<ViewStyle>;
}

function FormField({
  label,
  required = false,
  error,
  containerStyle,
  onBlur,
  onFocus,
  ...inputProps
}: FormFieldProps) {
  const [isFocused, setIsFocused] = useState(false);

  return (
    <View style={[styles.field, containerStyle]}>
      <Text style={styles.fieldLabel}>
        {label}
        {required ? <Text style={styles.requiredMark}>*</Text> : null}
      </Text>
      <TextInput
        onBlur={(event) => {
          setIsFocused(false);
          onBlur?.(event);
        }}
        onFocus={(event) => {
          setIsFocused(true);
          onFocus?.(event);
        }}
        placeholderTextColor={colors.mutedText}
        style={[
          styles.input,
          isFocused && styles.inputFocused,
          error && styles.invalidInput,
        ]}
        {...inputProps}
      />
      {error ? <FieldWarning message={error} /> : null}
    </View>
  );
}

function FieldWarning({ message }: { message: string }) {
  return (
    <View style={styles.fieldWarning}>
      <Ionicons
        color={FIELD_WARNING_COLOR}
        name="information-circle-outline"
        size={14}
      />
      <Text accessibilityRole="alert" style={styles.fieldWarningText}>
        {message}
      </Text>
    </View>
  );
}

function getToday(): string {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${today.getFullYear()}-${month}-${day}`;
}

function parseDate(value: string): Date {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function formatDate(value: string): string {
  return parseDate(value).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

function isSelectableDate(value: string): boolean {
  return isValidDate(value) && value <= getToday();
}

function getDaysInMonth(year: number, month: number): number {
  if (month < 1 || month > 12) return 31;
  if (month === 2) {
    const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    return leapYear ? 29 : 28;
  }
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

export function AddPanItemModal({
  visible,
  onClose,
  onSave,
  customCategories = [],
  initialItem,
}: AddPanItemModalProps) {
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [variant, setVariant] = useState('');
  const [category, setCategory] = useState('');
  const [categoryPickerVisible, setCategoryPickerVisible] = useState(false);
  const [dateEntryVisible, setDateEntryVisible] = useState(false);
  const [customCategoryMode, setCustomCategoryMode] = useState(false);
  const [customCategory, setCustomCategory] = useState('');
  const [price, setPrice] = useState('');
  const [acquisitionType, setAcquisitionType] =
    useState<NewPanItemInput['acquisition_type']>('bought');
  const [acquiredOn, setAcquiredOn] = useState(getToday);
  const [dateYear, setDateYear] = useState(() => getToday().slice(0, 4));
  const [dateMonth, setDateMonth] = useState('');
  const [dateDay, setDateDay] = useState('');
  const [datePicker, setDatePicker] = useState<'month' | 'day' | null>(null);
  const [saving, setSaving] = useState(false);
  const [priceInputFocused, setPriceInputFocused] = useState(false);
  const [customCategoryInputFocused, setCustomCategoryInputFocused] =
    useState(false);
  const [focusedDatePart, setFocusedDatePart] = useState<
    'year' | 'month' | 'day' | null
  >(null);
  const [cancelConfirmationVisible, setCancelConfirmationVisible] =
    useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    name?: string;
    brand?: string;
    category?: string;
    price?: string;
  }>({});

  function resetForm(item?: VanityItem) {
    const acquiredDate = item?.acquired_on.slice(0, 10) ?? getToday();
    const [legacyYear, legacyMonth, legacyDay] = acquiredDate.split('-');
    const year = item?.date_year ? String(item.date_year) : legacyYear;
    const month =
      item?.date_precision && item.date_precision !== 'year'
        ? item.date_month
          ? String(item.date_month).padStart(2, '0')
          : ''
        : item?.date_year
          ? ''
          : item
            ? legacyMonth
            : '';
    const day =
      item?.date_precision === 'day'
        ? item.date_day
          ? String(item.date_day).padStart(2, '0')
          : ''
        : item?.date_year
          ? ''
          : item
            ? legacyDay
            : '';
    setName(item?.name ?? '');
    setBrand(item?.brand ?? '');
    setVariant(item?.variant ?? '');
    setCategory(item?.category ?? '');
    setCategoryPickerVisible(false);
    setDateEntryVisible(false);
    setCustomCategoryMode(false);
    setCustomCategory('');
    setPrice(item?.price?.toString() ?? '');
    setAcquisitionType(item?.acquisition_type ?? 'bought');
    setAcquiredOn(acquiredDate);
    setDateYear(year);
    setDateMonth(month);
    setDateDay(day);
    setDatePicker(null);
    setError(null);
    setFieldErrors({});
  }

  useEffect(() => {
    if (!visible) return;
    resetForm(initialItem);
  }, [initialItem, visible]);

  function selectCategory(value: string) {
    setCategory(value);
    setFieldErrors((current) => ({ ...current, category: undefined }));
    setCategoryPickerVisible(false);
    setCustomCategoryMode(false);
    setCustomCategory('');
    setError(null);
  }

  function openDateEntry() {
    if (!initialItem?.date_year) {
      setDateYear(acquiredOn.slice(0, 4));
      setDateMonth('');
      setDateDay('');
    }
    setDateEntryVisible(true);
  }

  function changeDatePart(part: 'year' | 'month' | 'day', value: string) {
    const digits = value.replace(/\D/g, '');
    const currentYear = new Date().getFullYear();
    const limits = { year: 4, month: 2, day: 2 };
    let limitedDigits = digits.slice(0, limits[part]);

    if (limitedDigits === '') {
      const nextParts = {
        year: dateYear,
        month: dateMonth,
        day: dateDay,
        [part]: '',
      };
      setDateYear(nextParts.year);
      setDateMonth(nextParts.month);
      setDateDay(nextParts.day);
      return;
    }

    let numericValue = Number(limitedDigits);
    if (part === 'year') {
      numericValue = Math.max(1, Math.min(currentYear, numericValue));
    } else if (part === 'month') {
      numericValue = Math.min(12, numericValue);
      if (numericValue < 1) numericValue = 1;
    } else {
      const year = Number(dateYear);
      const month = Number(dateMonth);
      const maxDay = getDaysInMonth(year >= 1 ? year : currentYear, month);
      numericValue = Math.min(maxDay, Math.max(1, numericValue));
    }

    let nextValue = String(numericValue);
    if (part === 'month' || part === 'day') {
      nextValue = nextValue.padStart(limitedDigits.length === 2 ? 2 : 1, '0');
    }
    if (part === 'year') {
      nextValue = String(numericValue).slice(0, 4);
    }
    const nextParts = {
      year: dateYear,
      month: dateMonth,
      day: dateDay,
      [part]: nextValue,
    };
    if (part === 'year' || part === 'month') {
      const nextYear = Number(nextParts.year);
      const nextMonth = Number(nextParts.month);
      const currentDay = Number(nextParts.day);
      if (
        nextYear >= 1 &&
        nextMonth >= 1 &&
        nextMonth <= 12 &&
        currentDay >= 1
      ) {
        const maxDay = getDaysInMonth(nextYear, nextMonth);
        if (currentDay > maxDay) {
          nextParts.day = String(maxDay).padStart(2, '0');
        }
      }
    }
    setDateYear(nextParts.year);
    setDateMonth(nextParts.month);
    setDateDay(nextParts.day);
  }

  function useToday() {
    const today = new Date();
    setDateYear(String(today.getFullYear()));
    setDateMonth(String(today.getMonth() + 1).padStart(2, '0'));
    setDateDay(String(today.getDate()).padStart(2, '0'));
  }

  function confirmDateEntry() {
    if (!hasValidPartialDate) return;
    const month = dateMonth ? dateMonth.padStart(2, '0') : '01';
    const day =
      dateMonth && dateDay ? dateDay.padStart(2, '0') : '01';
    setAcquiredOn(`${dateYear}-${month}-${day}`);
    setDateEntryVisible(false);
  }

  function cancelDateEntry() {
    const [year, month, day] = acquiredOn.slice(0, 10).split('-');
    setDateYear(initialItem?.date_year ? String(initialItem.date_year) : year);
    setDateMonth(
      initialItem?.date_precision === 'month' || initialItem?.date_precision === 'day'
        ? String(initialItem.date_month ?? '').padStart(2, '0')
        : initialItem?.date_year
          ? ''
          : month,
    );
    setDateDay(
      initialItem?.date_precision === 'day'
        ? String(initialItem.date_day ?? '').padStart(2, '0')
        : initialItem?.date_year
          ? ''
          : day,
    );
    setDateEntryVisible(false);
  }

  function hasUnsavedChanges() {
    if (initialItem) {
      return (
        name.trim() !== initialItem.name ||
        brand.trim() !== initialItem.brand ||
        variant.trim() !== (initialItem.variant ?? '') ||
        category !== initialItem.category ||
        price.trim() !== (initialItem.price?.toString() ?? '') ||
        acquisitionType !== initialItem.acquisition_type ||
        acquiredOn !== initialItem.acquired_on.slice(0, 10)
      );
    }

    return Boolean(
      name.trim() ||
        brand.trim() ||
        variant.trim() ||
        category ||
        customCategory.trim() ||
        price.trim() ||
        acquisitionType !== 'bought' ||
        acquiredOn !== getToday(),
    );
  }

  function cancelForm() {
    if (saving) return;
    if (!hasUnsavedChanges()) {
      resetForm();
      onClose();
      return;
    }

    setCancelConfirmationVisible(true);
  }

  function discardForm() {
    setCancelConfirmationVisible(false);
    resetForm();
    onClose();
  }

  async function submit() {
    if (saving) return;
    const normalizedName = name.trim();
    const normalizedBrand = brand.trim();
    const normalizedCategory = category.trim();
    const parsedPrice = Number(price);

    const nextFieldErrors = {
      ...(!normalizedName
        ? { name: 'Add a product name to continue.' }
        : {}),
      ...(!normalizedBrand ? { brand: 'Add a brand to continue.' } : {}),
      ...(!normalizedCategory
        ? { category: 'Choose a category to continue.' }
        : {}),
      ...(acquisitionType === 'bought' &&
      (!price.trim() || !Number.isFinite(parsedPrice) || parsedPrice < 0)
        ? {
            price: price.trim()
              ? 'Enter a valid price.'
              : 'Enter a price to continue.',
          }
        : {}),
    };
    setFieldErrors(nextFieldErrors);

    if (Object.keys(nextFieldErrors).length > 0) {
      return;
    }
    if (!hasValidPartialDate) {
      setError('Enter a valid year.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const purchaseDate = {
        year: Number(dateYear),
        ...(dateMonth ? { month: Number(dateMonth) } : {}),
        ...(dateMonth && dateDay ? { day: Number(dateDay) } : {}),
      };
      const datePrecision: NewPanItemInput['date_precision'] = dateMonth
        ? dateDay
          ? 'day'
          : 'month'
        : 'year';
      const savePayload = {
        name: normalizedName,
        brand: normalizedBrand,
        ...(variant.trim() ? { variant: variant.trim() } : {}),
        category: normalizedCategory,
        ...(acquisitionType === 'bought' ? { price: parsedPrice } : {}),
        acquisition_type: acquisitionType,
        acquired_on: acquiredOn,
        date_year: Number(dateYear),
        date_month: dateMonth ? Number(dateMonth) : null,
        date_day: dateMonth && dateDay ? Number(dateDay) : null,
        date_precision: datePrecision,
        current_progress: initialItem?.current_progress ?? 0,
        rating: initialItem?.rating ?? 0,
        purchases: initialItem?.purchases?.length
          ? initialItem.purchases
          : [{
              id: 'purchase-1',
              purchaseNumber: 1,
              isGift: acquisitionType === 'gifted',
              price: acquisitionType === 'bought' ? parsedPrice : null,
              date: purchaseDate,
              status: 'in_progress' as const,
              progressLogs: [],
            }],
        ...(initialItem
          ? {
              status: initialItem.status,
            }
          : {}),
      };
      console.log('Saving new product payload', savePayload);
      await onSave(savePayload);
      onClose();
    } catch (cause) {
      console.error('Unable to save product', cause);
      const causeMessage =
        cause instanceof Error
          ? cause.message
          : typeof cause === 'object' &&
              cause !== null &&
              'message' in cause &&
              typeof cause.message === 'string'
            ? cause.message
            : null;
      setError(
        causeMessage ?? 'Unable to save this product. Please try again.',
      );
    } finally {
      setSaving(false);
    }
  }

  const yearNumber = Number(dateYear);
  const monthNumber = dateMonth ? Number(dateMonth) : 0;
  const dayNumber = dateDay ? Number(dateDay) : 0;
  const hasValidPartialDate =
    /^\d{4}$/.test(dateYear) &&
    yearNumber >= 1 &&
    (!monthNumber ||
      (monthNumber >= 1 &&
        monthNumber <= 12 &&
        (!dayNumber ||
          dayNumber >= 1 &&
          dayNumber <= getDaysInMonth(yearNumber, monthNumber))));
  return (
    <Modal
      animationType="slide"
      onRequestClose={() => {
        if (cancelConfirmationVisible) {
          setCancelConfirmationVisible(false);
          return;
        }
        cancelForm();
      }}
      statusBarTranslucent
      transparent
      visible={visible}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.overlay}
      >
        <View style={styles.keyboardArea}>
          <SafeAreaView edges={['bottom']} style={styles.sheet}>
            <View style={styles.heading}>
              <View>
                <Text style={styles.title}>
                  {initialItem ? 'Edit product' : 'Add a product'}
                </Text>
                <Text style={styles.subtitle}>
                  {initialItem
                    ? 'Update your product details.'
                    : 'Start tracking your progress.'}
                </Text>
              </View>
              <Pressable
                accessibilityLabel={`Close ${initialItem ? 'edit' : 'add'} product form`}
                accessibilityRole="button"
                disabled={saving}
                onPress={cancelForm}
                style={styles.closeButton}
              >
                <Ionicons color={colors.neutralIcon} name="close" size={23} />
              </Pressable>
            </View>
            <ScrollView
              style={styles.formScroll}
              contentContainerStyle={styles.form}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <FormField
                autoCapitalize="words"
                label="Product name"
                maxLength={50}
                required
                error={fieldErrors.name}
                onChangeText={(value) => {
                  setName(value);
                  if (value.trim()) {
                    setFieldErrors((current) => ({
                      ...current,
                      name: undefined,
                    }));
                  }
                }}
                placeholder="e.g. Lipstick"
                value={name}
              />
              <FormField
                autoCapitalize="words"
                label="Brand"
                maxLength={50}
                required
                error={fieldErrors.brand}
                onChangeText={(value) => {
                  setBrand(value);
                  if (value.trim()) {
                    setFieldErrors((current) => ({
                      ...current,
                      brand: undefined,
                    }));
                  }
                }}
                placeholder="Brand name"
                value={brand}
              />
              <FormField
                autoCapitalize="words"
                label="Variant (optional)"
                maxLength={50}
                onChangeText={setVariant}
                placeholder="Shade or finish"
                value={variant}
              />
              <View style={styles.field}>
                <Text style={styles.fieldLabel}>
                  Category<Text style={styles.requiredMark}>*</Text>
                </Text>
                <Pressable
                  accessibilityLabel={
                    category ? `Category: ${category}` : 'Select category'
                  }
                  accessibilityRole="button"
                  onPress={() => {
                    setCustomCategoryMode(false);
                    setCustomCategory('');
                    setCategoryPickerVisible(true);
                  }}
                  style={[
                    styles.categorySelector,
                    fieldErrors.category && styles.invalidInput,
                  ]}
                >
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.categorySelectorText,
                      !category && styles.categoryPlaceholder,
                    ]}
                  >
                    {category || 'Select Category'}
                  </Text>
                  <Ionicons
                    color={colors.neutralIcon}
                    name="chevron-down"
                    size={18}
                  />
                </Pressable>
                {fieldErrors.category ? (
                  <FieldWarning message={fieldErrors.category} />
                ) : null}
              </View>

              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Price or gift</Text>
                <View style={styles.choiceRow}>
                  {(['bought', 'gifted'] as const).map((choice) => {
                    const selected = acquisitionType === choice;
                    return (
                      <Pressable
                        accessibilityRole="radio"
                        accessibilityState={{ checked: selected }}
                        key={choice}
                        onPress={() => setAcquisitionType(choice)}
                        style={[
                          styles.choice,
                          selected && styles.selectedChoice,
                        ]}
                      >
                        <Text
                          style={[
                            styles.choiceText,
                            selected && styles.selectedChoiceText,
                          ]}
                        >
                          {choice === 'bought' ? 'Bought' : 'Gift'}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
              {acquisitionType === 'bought' ? (
                <View style={styles.purchaseRow}>
                  <View style={[styles.field, styles.purchaseColumn]}>
                    <Text style={styles.fieldLabel}>
                      Price (₱)
                      {acquisitionType === 'bought' ? (
                        <Text style={styles.requiredMark}>*</Text>
                      ) : null}
                    </Text>
                    <View style={styles.purchaseInputContainer}>
                      <TextInput
                        keyboardType="decimal-pad"
                        onBlur={() => setPriceInputFocused(false)}
                        onChangeText={(value) => {
                          setPrice(value);
                          if (
                            value.trim() &&
                            Number.isFinite(Number(value)) &&
                            Number(value) >= 0
                          ) {
                            setFieldErrors((current) => ({
                              ...current,
                              price: undefined,
                            }));
                          }
                        }}
                        onFocus={() => setPriceInputFocused(true)}
                        placeholder="0.00"
                        placeholderTextColor={colors.mutedText}
                        style={[
                          styles.input,
                          priceInputFocused && styles.inputFocused,
                          fieldErrors.price && styles.invalidInput,
                        ]}
                        value={price}
                      />
                    </View>
                    {fieldErrors.price ? (
                      <FieldWarning message={fieldErrors.price} />
                    ) : null}
                  </View>
                  <View style={[styles.field, styles.purchaseColumn]}>
                    <Text style={styles.fieldLabel}>Purchase date</Text>
                    <Pressable
                      accessibilityLabel={`Purchase date: ${formatPartialDate(
                        initialItem?.date_year ?? acquiredOn.slice(0, 4),
                        initialItem?.date_month,
                        initialItem?.date_day,
                      )}`}
                      accessibilityRole="button"
                      onPress={openDateEntry}
                      style={[styles.dateSelector, styles.purchaseDateSelector]}
                    >
                      <Text numberOfLines={1} style={styles.dateSelectorText}>
                        {formatPartialDate(
                          initialItem?.date_year ?? acquiredOn.slice(0, 4),
                          initialItem?.date_month,
                          initialItem?.date_day,
                        )}
                      </Text>
                      <Ionicons
                        color={colors.neutralIcon}
                        name="create-outline"
                        size={18}
                      />
                    </Pressable>
                  </View>
                </View>
              ) : (
                <View style={styles.field}>
                  <Text style={styles.fieldLabel}>Gift date</Text>
                  <Pressable
                    accessibilityLabel={`Gift date: ${formatPartialDate(
                      initialItem?.date_year ?? acquiredOn.slice(0, 4),
                      initialItem?.date_month,
                      initialItem?.date_day,
                    )}`}
                    accessibilityRole="button"
                    onPress={openDateEntry}
                    style={styles.dateSelector}
                  >
                    <Text numberOfLines={1} style={styles.dateSelectorText}>
                      {formatPartialDate(
                        initialItem?.date_year ?? acquiredOn.slice(0, 4),
                        initialItem?.date_month,
                        initialItem?.date_day,
                      )}
                    </Text>
                    <Ionicons
                      color={colors.neutralIcon}
                      name="create-outline"
                      size={18}
                    />
                  </Pressable>
                </View>
              )}
              {error ? (
                <Text accessibilityRole="alert" style={styles.error}>
                  {error}
                </Text>
              ) : null}
              <View style={styles.actions}>
                <Pressable
                  accessibilityRole="button"
                  disabled={saving}
                  onPress={() => void submit()}
                  style={[styles.actionButton, styles.saveButton, saving && styles.disabled]}
                >
                  {saving ? (
                    <ActivityIndicator color={colors.cream} />
                  ) : (
                    <Text style={styles.saveText}>
                      {initialItem ? 'Save changes' : 'Add product'}
                    </Text>
                  )}
                </Pressable>
              </View>
            </ScrollView>
          </SafeAreaView>
        </View>
        <Modal
          animationType="slide"
          onRequestClose={() => setCategoryPickerVisible(false)}
          transparent
          visible={categoryPickerVisible}
        >
          <View style={styles.categoryOverlay}>
            <View style={styles.categorySheet}>
              <View style={styles.categoryHeading}>
                <View>
                  <Text style={styles.categoryTitle}>Choose a category</Text>
                  <Text style={styles.categorySubtitle}>
                    Select a product type or add your own.
                  </Text>
                </View>
                <Pressable
                  accessibilityLabel="Close category selector"
                  accessibilityRole="button"
                  onPress={() => setCategoryPickerVisible(false)}
                  style={styles.closeButton}
                >
                  <Ionicons color={colors.neutralIcon} name="close" size={23} />
                </Pressable>
              </View>
              <ScrollView
                contentContainerStyle={styles.categoryList}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                {PRODUCT_CATEGORIES.map((group) => (
                  <View key={group.title} style={styles.categoryGroup}>
                    <Text style={styles.categoryGroupTitle}>{group.title}</Text>
                    <View style={styles.categoryOptions}>
                      {group.options.map((option) => {
                        const selected = category === option;
                        return (
                          <Pressable
                            accessibilityRole="radio"
                            accessibilityState={{ checked: selected }}
                            key={option}
                            onPress={() => selectCategory(option)}
                            style={[
                              styles.categoryOption,
                              selected && styles.selectedCategoryOption,
                            ]}
                          >
                            <Text
                              style={[
                                styles.categoryOptionText,
                                selected && styles.selectedCategoryOptionText,
                              ]}
                            >
                              {option}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                ))}
                <View style={styles.customCategorySection}>
                  <Text style={styles.categoryGroupTitle}>Custom</Text>
                  {customCategories.length > 0 ? (
                    <View style={styles.categoryOptions}>
                      {customCategories.map((option) => {
                        const selected = category === option;
                        return (
                          <Pressable
                            accessibilityRole="radio"
                            accessibilityState={{ checked: selected }}
                            key={option}
                            onPress={() => selectCategory(option)}
                            style={[
                              styles.categoryOption,
                              selected && styles.selectedCategoryOption,
                            ]}
                          >
                            <Text
                              style={[
                                styles.categoryOptionText,
                                selected && styles.selectedCategoryOptionText,
                              ]}
                            >
                              {option}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  ) : null}
                  {!customCategoryMode ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setCustomCategoryMode(true)}
                      style={styles.customCategoryOption}
                    >
                      <Ionicons
                        color={colors.neutralIcon}
                        name="add"
                        size={18}
                      />
                      <Text style={styles.customCategoryOptionText}>
                        Custom Category
                      </Text>
                    </Pressable>
                  ) : (
                    <>
                      <TextInput
                        accessibilityLabel="Custom category name"
                        autoCapitalize="words"
                        onBlur={() => setCustomCategoryInputFocused(false)}
                        onChangeText={setCustomCategory}
                        onFocus={() => setCustomCategoryInputFocused(true)}
                        placeholder="Enter a custom category"
                        placeholderTextColor={colors.mutedText}
                        returnKeyType="done"
                        style={[
                          styles.input,
                          customCategoryInputFocused && styles.inputFocused,
                        ]}
                        value={customCategory}
                      />
                      <Pressable
                        accessibilityRole="button"
                        disabled={!customCategory.trim()}
                        onPress={() => selectCategory(customCategory.trim())}
                        style={[
                          styles.customCategoryButton,
                          !customCategory.trim() && styles.disabled,
                        ]}
                      >
                        <Text style={styles.customCategoryButtonText}>
                          Use Custom Category
                        </Text>
                      </Pressable>
                    </>
                  )}
                </View>
              </ScrollView>
            </View>
          </View>
        </Modal>
        <Modal
          animationType="slide"
          onRequestClose={cancelDateEntry}
          transparent
          visible={dateEntryVisible}
        >
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={styles.dateEntryOverlay}
          >
            <View style={styles.dateEntryKeyboardArea}>
              <SafeAreaView
                edges={[]}
                style={styles.dateEntrySheet}
              >
                <ScrollView
                  contentContainerStyle={styles.dateEntryContentContainer}
                  keyboardShouldPersistTaps="handled"
                  style={styles.dateEntryContent}
                >
                  <View style={styles.dateEntryModalHeader}>
                    <View>
                      <Text style={styles.dateEntryModalTitle}>
                        {acquisitionType === 'gifted'
                          ? 'Gift date'
                          : 'Purchase date'}
                      </Text>
                      <Text style={styles.dateEntrySelectedDate}>
                        {hasValidPartialDate
                          ? formatPartialDate(
                              dateYear,
                              dateMonth ? Number(dateMonth) : undefined,
                              dateDay ? Number(dateDay) : undefined,
                            )
                          : 'Enter a valid year'}
                      </Text>
                    </View>
                    <Pressable
                      accessibilityLabel="Cancel date entry"
                      accessibilityRole="button"
                      onPress={cancelDateEntry}
                      style={styles.closeButton}
                    >
                      <Ionicons
                        color={colors.neutralIcon}
                        name="close"
                        size={23}
                      />
                    </Pressable>
                  </View>
                  <View style={styles.dateEntryCard}>
                    <View style={styles.dateEntryHeading}>
                      <Pressable
                        accessibilityRole="button"
                        onPress={useToday}
                        style={styles.todayButton}
                      >
                        <Text style={styles.todayButtonText}>Today</Text>
                      </Pressable>
                    </View>
                    <View style={styles.dateEntryFields}>
                      <View style={[styles.datePartField, styles.dateYearField]}>
                        <Text style={styles.datePartLabel}>Year</Text>
                        <TextInput
                          accessibilityLabel="Year"
                          keyboardType="number-pad"
                          maxLength={4}
                          onChangeText={(value) => changeDatePart('year', value)}
                          placeholder="YYYY"
                          placeholderTextColor={colors.mutedText}
                          style={styles.datePartInput}
                          value={dateYear}
                        />
                      </View>
                      <View style={styles.datePartField}>
                        <Text style={styles.datePartLabel}>Month (optional)</Text>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => setDatePicker('month')}
                          style={styles.dateSelect}
                        >
                          <Text numberOfLines={1} style={styles.dateSelectText}>
                            {dateMonth
                              ? [
                                  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
                                  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
                                ][Number(dateMonth) - 1]
                              : '—'}
                          </Text>
                          <Ionicons color={colors.neutralIcon} name="chevron-down" size={16} />
                        </Pressable>
                      </View>
                      <View style={styles.datePartField}>
                        <Text style={styles.datePartLabel}>Day (optional)</Text>
                        <Pressable
                          accessibilityRole="button"
                          disabled={!dateMonth}
                          onPress={() => setDatePicker('day')}
                          style={[
                            styles.dateSelect,
                            !dateMonth && styles.dateSelectDisabled,
                          ]}
                        >
                          <Text style={styles.dateSelectText}>
                            {dateDay || '—'}
                          </Text>
                          <Ionicons color={colors.neutralIcon} name="chevron-down" size={16} />
                        </Pressable>
                      </View>
                    </View>
                  </View>
                </ScrollView>
                <View style={styles.dateEntryActions}>
                  <Pressable
                    accessibilityRole="button"
                    disabled={!hasValidPartialDate}
                    onPress={confirmDateEntry}
                    style={[
                      styles.dateEntryAction,
                      styles.confirmDateAction,
                      !hasValidPartialDate && styles.disabled,
                    ]}
                  >
                    <Text style={styles.confirmDateText}>Confirm date</Text>
                  </Pressable>
                </View>
              </SafeAreaView>
            </View>
          </KeyboardAvoidingView>
        </Modal>
        <Modal
          animationType="slide"
          onRequestClose={() => setDatePicker(null)}
          transparent
          visible={datePicker !== null}
        >
          <Pressable
            onPress={() => setDatePicker(null)}
            style={styles.datePickerOverlay}
          >
            <Pressable style={styles.datePickerSheet}>
              <Text style={styles.datePickerTitle}>
                {datePicker === 'month' ? 'Select month' : 'Select day'}
              </Text>
              <ScrollView style={styles.datePickerList}>
                {datePicker === 'month' ? (
                  <>
                    <Pressable
                      onPress={() => {
                        setDateMonth('');
                        setDateDay('');
                        setDatePicker(null);
                      }}
                      style={styles.datePickerOption}
                    >
                      <Text style={styles.datePickerOptionText}>Optional</Text>
                    </Pressable>
                    {[
                      'January', 'February', 'March', 'April', 'May', 'June',
                      'July', 'August', 'September', 'October', 'November', 'December',
                    ].map((month, index) => (
                      <Pressable
                        key={month}
                        onPress={() => {
                          setDateMonth(String(index + 1).padStart(2, '0'));
                          setDateDay((current) => {
                            const max = getDaysInMonth(
                              Number(dateYear) || new Date().getFullYear(),
                              index + 1,
                            );
                            return current && Number(current) <= max ? current : '';
                          });
                          setDatePicker(null);
                        }}
                        style={styles.datePickerOption}
                      >
                        <Text style={styles.datePickerOptionText}>{month}</Text>
                      </Pressable>
                    ))}
                  </>
                ) : (
                  <>
                    <Pressable
                      onPress={() => {
                        setDateDay('');
                        setDatePicker(null);
                      }}
                      style={styles.datePickerOption}
                    >
                      <Text style={styles.datePickerOptionText}>Optional</Text>
                    </Pressable>
                    {Array.from(
                      {
                        length: getDaysInMonth(
                          Number(dateYear) || new Date().getFullYear(),
                          Number(dateMonth),
                        ),
                      },
                      (_, index) => index + 1,
                    ).map((day) => (
                      <Pressable
                        key={day}
                        onPress={() => {
                          setDateDay(String(day).padStart(2, '0'));
                          setDatePicker(null);
                        }}
                        style={styles.datePickerOption}
                      >
                        <Text style={styles.datePickerOptionText}>{day}</Text>
                      </Pressable>
                    ))}
                  </>
                )}
              </ScrollView>
            </Pressable>
          </Pressable>
        </Modal>
        <ConfirmationModal
          cancelText="Keep editing"
          confirmText="Discard"
          loading={saving}
          message="Your unsaved entries will be lost."
          onCancel={() => setCancelConfirmationVisible(false)}
          onConfirm={discardForm}
          title="Discard changes?"
          variant="destructive"
          visible={cancelConfirmationVisible}
        />
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(18, 18, 18, 0.45)',
  },
  keyboardArea: {
    flexShrink: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '100%',
    flexShrink: 1,
    overflow: 'hidden',
    paddingTop: spacing.lg,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.cream,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
  },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 21,
    fontWeight: '700',
  },
  subtitle: {
    color: colors.mutedText,
    fontSize: 13,
    marginTop: 3,
  },
  closeButton: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 19,
    backgroundColor: colors.backgroundSecondary,
  },
  form: {
    paddingBottom: 24,
  },
  formScroll: {
    flexShrink: 1,
  },
  field: {
    marginBottom: spacing.sm,
  },
  purchaseRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: spacing.sm,
  },
  purchaseColumn: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
  },
  purchaseInputContainer: {
    width: '100%',
  },
  purchaseDateSelector: {
    width: '100%',
  },
  fieldLabel: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 5,
  },
  requiredMark: {
    color: colors.error,
    fontWeight: '700',
  },
  fieldWarning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: 4,
  },
  fieldWarningText: {
    flexShrink: 1,
    color: FIELD_WARNING_COLOR,
    fontSize: 11,
  },
  input: {
    width: '100%',
    height: 44,
    paddingHorizontal: 12,
    paddingVertical: 0,
    color: colors.text,
    backgroundColor: '#FFFFFF',
    borderColor: '#D1D5DB',
    borderWidth: 1,
    borderRadius: 11,
    fontSize: 14,
    textAlignVertical: 'center',
  },
  inputFocused: {
    borderColor: '#D1D5DB',
  },
  invalidInput: {
    borderColor: '#D6A94B',
    borderWidth: 1,
    backgroundColor: '#FFFFFF',
  },
  dateSelector: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
    paddingHorizontal: 12,
    backgroundColor: '#FFFFFF',
    borderColor: '#D1D5DB',
    borderWidth: 1,
    borderRadius: 11,
  },
  dateSelectorText: {
    flexShrink: 1,
    color: colors.text,
    fontSize: 12,
  },
  dateEntryOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(18, 18, 18, 0.45)',
  },
  dateEntryKeyboardArea: {
    flexShrink: 1,
    justifyContent: 'flex-end',
  },
  dateEntrySheet: {
    maxHeight: '100%',
    flexShrink: 1,
    paddingTop: spacing.lg,
    paddingHorizontal: spacing.md,
    paddingBottom: 8,
    backgroundColor: colors.cream,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
  },
  dateEntryContent: {
    flexShrink: 1,
  },
  dateEntryContentContainer: {
    flexGrow: 1,
    paddingBottom: 8,
  },
  dateEntryModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  dateEntryModalTitle: {
    color: colors.textPrimary,
    fontSize: 19,
    fontWeight: '700',
  },
  dateEntrySelectedDate: {
    color: colors.mutedText,
    fontSize: 13,
    marginTop: 3,
  },
  dateEntryCard: {
    padding: 12,
    marginBottom: spacing.md,
    backgroundColor: '#F2F3F5',
    borderColor: '#E2E5E9',
    borderWidth: 1,
    borderRadius: 16,
  },
  dateEntryHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginBottom: spacing.sm,
  },
  todayButton: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: colors.neutralSurface,
    borderRadius: 11,
  },
  todayButtonText: {
    color: colors.neutralIcon,
    fontSize: 11,
    fontWeight: '700',
  },
  dateEntryFields: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.xs,
  },
  datePartField: {
    flex: 1,
    minWidth: 0,
  },
  dateYearField: {
    flex: 1.35,
  },
  datePartLabel: {
    color: colors.mutedText,
    fontSize: 10,
    fontWeight: '600',
    marginBottom: 5,
    textAlign: 'center',
  },
  datePartInput: {
    height: 44,
    paddingHorizontal: 8,
    color: '#374151',
    backgroundColor: '#F2F3F5',
    borderColor: '#E2E5E9',
    borderWidth: 1,
    borderRadius: 12,
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'left',
    textAlignVertical: 'center',
  },
  datePartSeparator: {
    color: colors.mutedText,
    fontSize: 16,
    fontWeight: '600',
    paddingBottom: 12,
  },
  dateSelect: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
    paddingHorizontal: 8,
    backgroundColor: '#F2F3F5',
    borderColor: '#E2E5E9',
    borderWidth: 1,
    borderRadius: 12,
  },
  dateSelectDisabled: {
    opacity: 0.45,
  },
  dateSelectText: {
    flexShrink: 1,
    color: '#374151',
    fontSize: 12,
  },
  datePickerOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(18, 18, 18, 0.45)',
  },
  datePickerSheet: {
    maxHeight: '70%',
    padding: spacing.md,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
  },
  datePickerTitle: {
    color: '#374151',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: spacing.sm,
  },
  datePickerList: {
    flexGrow: 0,
  },
  datePickerOption: {
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderBottomColor: '#E2E5E9',
    borderBottomWidth: 1,
  },
  datePickerOptionText: {
    color: '#374151',
    fontSize: 15,
  },
  invalidDateEntryInput: {
    borderColor: colors.error,
    backgroundColor: colors.errorSurface,
  },
  dateEntryHint: {
    color: colors.mutedText,
    fontSize: 11,
    marginTop: spacing.xs,
  },
  dateEntryActions: {
    marginTop: spacing.xs,
    marginBottom: 8,
    flexShrink: 0,
  },
  dateEntryAction: {
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
  },
  confirmDateAction: {
    backgroundColor: '#374151',
  },
  confirmDateText: {
    color: colors.backgroundPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  categorySelector: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    backgroundColor: '#FFFFFF',
    borderColor: '#D1D5DB',
    borderWidth: 1,
    borderRadius: 11,
  },
  categorySelectorText: {
    flex: 1,
    color: colors.text,
    fontSize: 14,
    marginRight: spacing.sm,
  },
  categoryPlaceholder: {
    color: colors.mutedText,
  },
  categoryOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(18, 18, 18, 0.45)',
  },
  categorySheet: {
    maxHeight: '82%',
    paddingTop: spacing.lg,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    backgroundColor: colors.cream,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
  },
  categoryHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  categoryTitle: {
    color: colors.textPrimary,
    fontSize: 19,
    fontWeight: '700',
  },
  categorySubtitle: {
    color: colors.mutedText,
    fontSize: 12,
    marginTop: 3,
  },
  categoryList: {
    paddingBottom: spacing.md,
  },
  categoryGroup: {
    marginBottom: spacing.md,
  },
  categoryGroupTitle: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
    marginBottom: spacing.xs,
  },
  categoryOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  categoryOption: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: colors.warmWhite,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 16,
  },
  selectedCategoryOption: {
    backgroundColor: colors.brandSurface,
    borderColor: colors.brand,
  },
  categoryOptionText: {
    color: colors.mutedText,
    fontSize: 12,
  },
  selectedCategoryOptionText: {
    color: colors.brand,
    fontWeight: '600',
  },
  customCategorySection: {
    gap: spacing.xs,
    paddingTop: spacing.sm,
    borderTopColor: colors.border,
    borderTopWidth: 1,
  },
  customCategoryOption: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    backgroundColor: colors.backgroundSecondary,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 12,
  },
  customCategoryOptionText: {
    color: colors.neutralIcon,
    fontSize: 13,
    fontWeight: '600',
  },
  customCategoryButton: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.brand,
    borderRadius: 12,
  },
  customCategoryButtonText: {
    color: colors.backgroundPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  choiceRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  choice: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.backgroundPrimary,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 11,
  },
  selectedChoice: {
    backgroundColor: '#F2F3F5',
    borderColor: '#9CA3AF',
    borderWidth: 1,
  },
  choiceText: {
    color: '#6B7280',
    fontSize: 13,
    fontWeight: '600',
  },
  selectedChoiceText: {
    color: '#111827',
  },
  error: {
    color: colors.error,
    padding: spacing.sm,
    backgroundColor: colors.errorSurface,
    borderRadius: 8,
    fontSize: 13,
    marginBottom: spacing.sm,
  },
  actions: {
    marginTop: spacing.xs,
  },
  actionButton: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
  },
  saveButton: {
    backgroundColor: colors.brand,
  },
  saveText: {
    color: colors.backgroundPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.7,
  },
});
