globalThis.MAIN_CATEGORIES = [
    { 
        id: 'plot', 
        label: 'PLOT', 
        description: 'Information about the Plots and Configs', 
        subCategories: {
            configurations: 'Configurations',
            plots: 'Plots'
        } 
    },


    {
        id: 'parts',
        label: 'PARTS',
        description: 'Information about the Parts',
        subCategories: {
            parts: 'Parts',
            shapes: 'Shapes',
            meshes: 'Meshes',
            advanced: 'Advanced',
            logic: 'Logic',
            'complex-logic': 'Complex Logic',
            mechanical: 'Mechanical',
            rigs: 'Rigs'
        }
    },


    { 
        id: 'editor', 
        label: 'EDITOR', 
        description: 'Information about the Editor', 
        subCategories: {} 
    },


    { 
        id: 'miscellaneous', 
        label: 'MISC', 
        description: 'Random Information about Random Stuff', 
        subCategories: {
            events: 'Events',
            groups: 'Groups',
            others: 'Others'
        } 
    }

    // TODO - characters subcat at misc
    // TODO - editor subcategories
];
