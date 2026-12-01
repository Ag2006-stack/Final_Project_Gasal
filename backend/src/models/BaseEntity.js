export class BaseEntity {
  constructor(id = null) {
    if (new.target === BaseEntity) {
      throw new Error('BaseEntity is abstract and cannot be instantiated directly.');
    }
    this.id = id;
  }

  validate() {
    throw new Error('Subclasses must implement validate().');
  }

  toDTO() {
    throw new Error('Subclasses must implement toDTO().');
  }
}