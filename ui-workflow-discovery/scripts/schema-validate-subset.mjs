/**
 * Minimal JSON Schema subset validator for discovery.schema.json.
 * Supports: type, required, properties, additionalProperties, enum, const,
 * items, minLength, minimum, pattern, $ref (local #/$defs only).
 */

/**
 * @param {unknown} data
 * @param {object} schema
 * @param {object} rootSchema
 * @param {string} path
 * @returns {string[]}
 */
export function validateSubset(data, schema, rootSchema, path = "$") {
  const errors = [];
  if (!schema || typeof schema !== "object") return errors;

  if (schema.$ref) {
    const ref = schema.$ref;
    if (!ref.startsWith("#/")) {
      errors.push(`${path}: unsupported $ref ${ref}`);
      return errors;
    }
    const resolved = resolveRef(rootSchema, ref);
    if (!resolved) {
      errors.push(`${path}: unresolved $ref ${ref}`);
      return errors;
    }
    return validateSubset(data, resolved, rootSchema, path);
  }

  if (schema.const !== undefined && data !== schema.const) {
    errors.push(`${path}: expected const ${JSON.stringify(schema.const)}`);
    return errors;
  }

  if (schema.enum && !schema.enum.includes(data)) {
    errors.push(`${path}: must be one of ${schema.enum.join(", ")}`);
    return errors;
  }

  const types = schema.type;
  if (types) {
    const typeList = Array.isArray(types) ? types : [types];
    const ok = typeList.some((t) => matchesType(data, t));
    if (!ok) {
      errors.push(`${path}: expected type ${typeList.join("|")}, got ${typeof data}`);
      return errors;
    }
  }

  if (data === null || data === undefined) {
    return errors;
  }

  if (schema.type === "string" || (Array.isArray(schema.type) && schema.type.includes("string") && typeof data === "string")) {
    if (schema.minLength != null && data.length < schema.minLength) {
      errors.push(`${path}: string shorter than minLength ${schema.minLength}`);
    }
    if (schema.pattern && !new RegExp(schema.pattern).test(data)) {
      errors.push(`${path}: string does not match pattern ${schema.pattern}`);
    }
  }

  if (typeof data === "number" && schema.minimum != null && data < schema.minimum) {
    errors.push(`${path}: number below minimum ${schema.minimum}`);
  }

  if (Array.isArray(data)) {
    if (schema.minItems != null && data.length < schema.minItems) {
      errors.push(`${path}: array shorter than minItems ${schema.minItems}`);
    }
    if (schema.items) {
      data.forEach((item, i) => {
        errors.push(...validateSubset(item, schema.items, rootSchema, `${path}[${i}]`));
      });
    }
  }

  if (data && typeof data === "object" && !Array.isArray(data)) {
    if (schema.additionalProperties === false && schema.properties) {
      for (const key of Object.keys(data)) {
        if (!schema.properties[key]) {
          errors.push(`${path}: additional property not allowed: ${key}`);
        }
      }
    }
    if (schema.required) {
      for (const key of schema.required) {
        if (!(key in data)) {
          errors.push(`${path}: missing required property ${key}`);
        }
      }
    }
    if (schema.properties) {
      for (const [key, subSchema] of Object.entries(schema.properties)) {
        if (key in data) {
          errors.push(...validateSubset(data[key], subSchema, rootSchema, `${path}.${key}`));
        }
      }
    }
  }

  return errors;
}

function matchesType(data, type) {
  if (type === "null") return data === null;
  if (type === "array") return Array.isArray(data);
  if (type === "object") return data !== null && typeof data === "object" && !Array.isArray(data);
  if (type === "integer") return typeof data === "number" && Number.isInteger(data);
  return typeof data === type;
}

function resolveRef(root, ref) {
  const parts = ref.replace(/^#\//, "").split("/");
  let cur = root;
  for (const p of parts) {
    if (!cur || typeof cur !== "object") return null;
    cur = cur[p];
  }
  return cur;
}
