const MAX_LENGTHS = {
  displayName: 40,
  firmName: 100,
  city: 40,
  bio: 1000,
  contactPhone: 30,
};

function normalizeText(value, maxLength) {
  if (typeof value !== 'string') {
    return '';
  }
  return value.trim().slice(0, maxLength);
}

function normalizeList(value, maxItems, maxItemLength) {
  if (!Array.isArray(value)) {
    return [];
  }

  const seen = new Set();
  const result = [];
  for (const item of value) {
    if (typeof item !== 'string') {
      continue;
    }
    const normalized = item.trim().slice(0, maxItemLength);
    if (!normalized || seen.has(normalized)) {
      continue;
    }
    seen.add(normalized);
    result.push(normalized);
    if (result.length >= maxItems) {
      break;
    }
  }
  return result;
}

function normalizeProfileInput(input) {
  const source = input && typeof input === 'object' ? input : {};
  return {
    displayName: normalizeText(source.displayName, MAX_LENGTHS.displayName),
    firmName: normalizeText(source.firmName, MAX_LENGTHS.firmName),
    city: normalizeText(source.city, MAX_LENGTHS.city),
    practiceAreas: normalizeList(source.practiceAreas, 10, 20),
    bio: normalizeText(source.bio, MAX_LENGTHS.bio),
    contactPhone: normalizeText(source.contactPhone, MAX_LENGTHS.contactPhone) || null,
    enabledCaseTypes: normalizeList(source.enabledCaseTypes, 10, 30),
  };
}

function getPublishEligibility(profile) {
  const normalized = normalizeProfileInput(profile);
  const missingFields = [];

  if (!normalized.displayName) missingFields.push('displayName');
  if (!normalized.firmName) missingFields.push('firmName');
  if (!normalized.city) missingFields.push('city');
  if (normalized.practiceAreas.length === 0) missingFields.push('practiceAreas');
  if (!normalized.bio) missingFields.push('bio');
  if (normalized.enabledCaseTypes.length === 0) missingFields.push('enabledCaseTypes');

  return {
    ...normalized,
    canPublish: missingFields.length === 0,
    missingFields,
    enabledCaseTypeCount: normalized.enabledCaseTypes.length,
    reasons: missingFields.map((field) => `缺少必填资料：${field}`),
    verificationRequired: false,
  };
}


function normalizeVerificationInput(input) {
  const source = input && typeof input === 'object' ? input : {};
  return {
    lawyerLicenseNo: normalizeText(source.lawyerLicenseNo, 60),
  };
}
module.exports = {
  getPublishEligibility,
  normalizeProfileInput,
  normalizeVerificationInput,
};