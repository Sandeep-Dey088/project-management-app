export const slugify = (text) => {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-') // Replace spaces with -
    .replace(/[^\w\-]+/g, '') // Remove all non-word chars
    .replace(/\-\-+/g, '-') // Replace multiple - with single -
    .replace(/^-+/, '') // Trim - from start of text
    .replace(/-+$/, ''); // Trim - from end of text
};

export const generateUniqueSlug = async (name, model) => {
  let baseSlug = slugify(name);
  if (!baseSlug) {
    baseSlug = 'workspace';
  }
  
  let slug = baseSlug;
  let exists = await model.findOne({ slug });
  
  if (!exists) {
    return slug;
  }

  let unique = false;
  while (!unique) {
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    slug = `${baseSlug}-${randomSuffix}`;
    const checkExists = await model.findOne({ slug });
    if (!checkExists) {
      unique = true;
    }
  }
  
  return slug;
};
