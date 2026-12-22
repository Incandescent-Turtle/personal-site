---
title: 'Finding Duplicate People in Acadien Family Trees'
description: 'Studying whether family relationships can help identify duplicate people in a genealogical database.'
tags:
  - 'Genealogy'
  - 'Data analysis'
  - 'Machine learning'
---

*This is ongoing, unpublished work. This page is a very brief overview. More detailed results and a PDF report will be coming soon.*

In the summer of 2026, I worked on a genealogical database of Acadien families at le Centre acadien de l'Université Sainte-Anne, in Nova Scotia. I have continued with it since then as a research project at Queen's, looking at one question: how do you find people who appear in the database more than once?

## The problem

The database is made up of many family trees, and the same person can appear in more than one of them. Or even the same tree, multiple times. Comparing names only goes so far. Two records of one person might spell the name differently (Mary vs Marie, Comeau vs Comeaux, etc) or be missing details (Middle name missing, only a nickname recorded, a last name changed due to marriage, etc), while two different people can easily share the same name (there are many widely popular acadien names such as LeBlanc or Comeau, as well as very common given names such as Marie and Louise).

What a genealogical database does have is family relations. If two records have similar names, and their parents, spouses, and children also line up, they are much more likely to be the same person. I wanted to know when that extra context helps, and when it doesn't. This helps inform algorithms and methods developed to match individuals in the databse with their duplicate, which can help families recover lost information.

## What I did

I developed a few different methods to identify duplicates using text embeddings, criteria-based matching, a neural network with graph embeddings, and more. I then tested well they did at finding a match between a real record, and a copy of that record that I deleted and mangled information in. This showed how well the different methods could do with missing information, and how much they may be thrown off my errors.

I labelled 390 pairs of individuals by hand to create a small dataset of true matches and non-matches to then run further tests on. 

Part of the study was investigating how language models could make the same decision, with and without family information.

## What's next

There is a 6 page report on preliminary findings from this research. It is already enough to strongly identify hundreds of duplicates in the database. I want to flesh out this report a bit more, as it also includes benchmarks on transcribing french names phonetically, which is helpful when comparing spelling variantes. This work will have uses outside of this specific dataset.

Through this research I learned which duplicate strategies work best, and which ones are not well-suited to the problem. I have ideas in mind for models that will be very effective, and I would like to design these and benchmark them like the other methods. They center around using spelling-variant and nickname maps, phonetic codes, criteria-based matching, role-based matching (comparing the fathers, mothers, etc of pairs directly with each other), as well as vector embeddings (this can allow for unammed enteries be paired with possible duplicates).

This work will be then implemented into a project to create these links in the databse, so families can see possible matches for their loved ones, and potentially uncover more information they wouldn't have otherwise.