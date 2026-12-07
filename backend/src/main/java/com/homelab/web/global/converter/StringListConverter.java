package com.homelab.web.global.converter;

import com.fasterxml.jackson.core.type.TypeReference;
import jakarta.persistence.Converter;

import java.util.List;

@Converter
public class StringListConverter extends AbstractJsonListConverter<String> {

    @Override
    protected TypeReference<List<String>> typeReference() {
        return new TypeReference<>() {};
    }
}
