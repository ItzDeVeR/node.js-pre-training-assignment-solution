let taskArray = []
let currentItem = 1;

function create(data) {
    const timestamp = new Date;

    const newItem = {
        id: currentItem++,
        title: data.title,
        description: data.description || "",
        completed: data.completed ?? false,
        createdAt: timestamp,
        updatedAt: timestamp
    }

    taskArray.push(newItem);

    return newItem;
}

function getAll(filters = {}) {
    if (!Object.hasOwn(filters, 'completed')) {
        return taskArray;
    }

    return taskArray.filter((item) => item.completed === filters.completed);
}

function getById(id) {
    return taskArray.find((item) => item.id === id);
}

function remove(id) {
    const candidateId = taskArray.findIndex((item) => item.id === id);

    if (candidateId === -1) {
        return false
    }

    taskArray.splice(candidateId, 1);

    return true;
}

function update(id, changes) {
    let candidateItem = getById(id);

    if (!candidateItem) {
        return undefined;
    }

    if (Object.hasOwn(changes, 'title')) {
        candidateItem.title = changes.title;
    }

    if (Object.hasOwn(changes, 'description')) {
        candidateItem.description = changes.description;
    }

    if (Object.hasOwn(changes, 'completed')) {
        candidateItem.completed = changes.completed;
    }

    candidateItem.updatedAt = new Date;

    return candidateItem;
}

module.exports = {
    create,
    getAll,
    getById,
    remove,
    update
}